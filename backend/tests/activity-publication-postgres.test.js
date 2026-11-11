import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";
import * as establishmentsRepository from "../src/modules/establishments/establishments.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-199/201 activity publication", () => {
  let db, restore, pool, store, app, fixtures, routeId;
  const users = new Map(), sessions = new Set(), events = [], rides = [];
  const marker = `publication-${randomUUID()}`, origin = "http://localhost:5173", password = "test password 123";
  const email = role => `${marker}-${role}@example.test`;
  const path = type => `/api/v1/establishments/${fixtures.venues.full.est_id}/${type === "event" ? "events" : "organized-rides"}`;
  async function login(role) {
    const agent = request.agent(app);
    const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(role), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const send = (session, url, body = undefined) => {
    const req = session.agent.post(url).set("Origin", origin).set("X-CSRF-Token", session.token);
    return body === undefined ? req : req.send(body);
  };
  async function create(session, type, ended = false) {
    const startsAt = ended ? "2020-04-02T12:00:00Z" : "2099-04-02T12:00:00Z";
    const expectedEndAt = ended ? "2020-04-02T14:00:00Z" : "2099-04-02T14:00:00Z";
    const input = type === "event" ? { title: marker, description: "Event", accessMode: "registered_users",
      startsAt, expectedEndAt, capacity: 3, creditCost: 0, registrationStartsAt: "2019-01-01T00:00:00Z", registrationEndsAt: "2019-12-01T00:00:00Z" }
      : { title: marker, meetingPoint: "Plaza", routeId, startsAt, expectedEndAt, capacity: 3, creditCost: 0,
        registrationStartsAt: "2019-01-01T00:00:00Z", registrationEndsAt: "2019-12-01T00:00:00Z" };
    const result = await send(session, path(type), input).expect(201);
    (type === "event" ? events : rides).push(result.body.id); return result.body.id;
  }
  async function reservation(type, id, user, status = "confirmed") {
    const column = type === "event" ? "rsv_evt_id" : "rsv_ord_id";
    await db.owner.query(`INSERT INTO public.reservations (rsv_usr_id,${column},rsv_est_historical_id,rsv_confirmed_at,rsv_status,
      rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin) VALUES ($1,$2,$3,'2019-01-01T00:00:00Z',$4,0,
      CASE WHEN $4='cancelled' THEN '2019-01-02T00:00:00Z'::timestamptz END, CASE WHEN $4='cancelled' THEN 'resource_cancellation' END)`,
    [users.get(user), id, fixtures.venues.full.est_id, status]);
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    fixtures = await db.load(); const hash = await hashPassword(password);
    for (const role of ["admin", "manager", "user"]) users.set(role, await usersRepository.insertUser(db.owner,
      { name: "Test", lastName: "Publication", phone: "+34 000", email: email(role) }, hash));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2",
      [fixtures.venues.full.est_id, users.get("manager")]);
    routeId = (await db.owner.query(`INSERT INTO public.routes (rte_name,rte_difficulty,rte_route_type,rte_publication_status)
      VALUES ($1,'easy','linear','unpublished') RETURNING rte_id`, [marker])).rows[0].rte_id;
    await db.owner.query(`INSERT INTO public.route_points (rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude)
      VALUES ($1,10,'departure',40,-3),($1,30,'arrival',41,-4)`, [routeId]);
  }, 20000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[]) OR orc_ord_id=ANY($2::bigint[])", [events, rides]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[]) OR rsv_ord_id=ANY($2::bigint[])", [events, rides]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rides]);
        await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1", [routeId]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [routeId]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });
  for (const type of ["event", "ride"]) {
    it(`${type}: publishes, withdraws and republishes with correct public visibility`, async () => {
      const admin = await login("admin"), manager = await login("manager"); const id = await create(admin, type); const url = `${path(type)}/${id}`;
      await send(manager, `${url}/withdraw`).expect(409);
      expect((await send(manager, `${url}/publish`).expect(200).expect("Cache-Control", "no-store")).body.publicationStatus).toBe("published");
      const agenda = () => request(app).get("/api/v1/activities").expect(200);
      expect((await agenda()).body.items.some(item => item.type === type && item.id === id)).toBe(true);
      await send(manager, `${url}/publish`).expect(409);
      await send(manager, `${url}/withdraw`).expect(200);
      expect((await agenda()).body.items.some(item => item.type === type && item.id === id)).toBe(false);
      await send(manager, `${url}/withdraw`).expect(409);
      await send(manager, `${url}/publish`).expect(200);
      const col = type === "event" ? "orc_evt_id" : "orc_ord_id";
      const audit = await db.owner.query(`SELECT orc_operation_type FROM public.operation_records WHERE ${col}=$1 ORDER BY orc_id`, [id]);
      expect(audit.rows.map(row => row.orc_operation_type)).toEqual(["create", "publish", "withdraw", "publish"]);
    });
    it(`${type}: respects authorization, CSRF and strict empty bodies`, async () => {
      const admin = await login("admin"), manager = await login("manager"), user = await login("user"); const id = await create(admin, type); const url = `${path(type)}/${id}/publish`;
      await request(app).post(url).set("Origin", origin).expect(403);
      await user.agent.post(url).set("Origin", origin).set("X-CSRF-Token", user.token).expect(403);
      await manager.agent.post(url).set("Origin", origin).expect(403);
      await send(manager, url, { publicationStatus: "published" }).expect(422);
      await send(manager, url, {}).expect(200);
      await send(admin, `${path(type)}/bad/withdraw`).expect(400);
      await send(admin, `/api/v1/establishments/${fixtures.venues.inactive.est_id}/${type === "event" ? "events" : "organized-rides"}/${id}/withdraw`).expect(404);
    });
    it(`${type}: cancelled and historical reservations do not block, future confirmed do`, async () => {
      const admin = await login("admin");
      const future = await create(admin, type); const futureUrl = `${path(type)}/${future}`;
      await send(admin, `${futureUrl}/publish`).expect(200);
      await reservation(type, future, "user", "cancelled");
      await send(admin, `${futureUrl}/withdraw`).expect(200); await send(admin, `${futureUrl}/publish`).expect(200);
      await reservation(type, future, "manager");
      await send(admin, `${futureUrl}/withdraw`).expect(409);
      const detail = await admin.agent.get(futureUrl).expect(200); expect(detail.body.publicationStatus).toBe("published");
      const past = await create(admin, type, true); const pastUrl = `${path(type)}/${past}`;
      await send(admin, `${pastUrl}/publish`).expect(200); await reservation(type, past, "user");
      await send(admin, `${pastUrl}/withdraw`).expect(200);
      const col = type === "event" ? "rsv_evt_id" : "rsv_ord_id";
      expect((await db.owner.query(`SELECT count(*)::int n FROM public.reservations WHERE ${col}=$1 AND rsv_status='confirmed'`, [past])).rows[0].n).toBe(1);
    });
    it(`${type}: confirmed reservation blocks withdrawal while the activity is in progress`, async () => {
      const admin = await login("admin"), id = await create(admin, type), url = `${path(type)}/${id}`;
      const table = type === "event" ? "events" : "organized_rides", prefix = type === "event" ? "evt" : "ord";
      await db.owner.query(`UPDATE public.${table} SET ${prefix}_starts_at='2020-01-01T00:00:00Z' WHERE ${prefix}_id=$1`, [id]);
      await send(admin, `${url}/publish`).expect(200); await reservation(type, id, "user");
      await send(admin, `${url}/withdraw`).expect(409);
    });
    it(`${type}: cancelled resources remain publicly readable but cannot be republished`, async () => {
      const admin = await login("admin"), id = await create(admin, type), url = `${path(type)}/${id}`;
      await send(admin, `${url}/publish`).expect(200);
      const table = type === "event" ? "events" : "organized_rides", prefix = type === "event" ? "evt" : "ord";
      await db.owner.query(`UPDATE public.${table} SET ${prefix}_cancelled=true WHERE ${prefix}_id=$1`, [id]);
      expect((await request(app).get("/api/v1/activities").expect(200)).body.items.some(item => item.type === type && item.id === id && item.cancelled)).toBe(true);
      await send(admin, `${url}/withdraw`).expect(200); await send(admin, `${url}/publish`).expect(409);
    });
    it(`${type}: rolls back when audit fails`, async () => {
      const admin = await login("admin"), id = await create(admin, type), url = `${path(type)}/${id}`;
      const spy = vi.spyOn(auditRepository, "insertActivityPublication").mockRejectedValueOnce(new Error("audit"));
      try { await send(admin, `${url}/publish`).expect(500); } finally { spy.mockRestore(); }
      expect((await admin.agent.get(url).expect(200)).body.publicationStatus).toBe("unpublished");
    });
    it(`${type}: rechecks confirmed reservations after a concurrent lock wait`, async () => {
      const admin = await login("admin"), id = await create(admin, type), url = `${path(type)}/${id}`;
      await send(admin, `${url}/publish`).expect(200);
      let signal; const reached = new Promise(resolve => { signal = resolve; });
      const original = establishmentsRepository.lockEstablishment;
      const spy = vi.spyOn(establishmentsRepository, "lockEstablishment").mockImplementation((...args) => { const result = original(...args); signal(); return result; });
      await db.owner.query("BEGIN");
      try {
        await db.owner.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR UPDATE", [fixtures.venues.full.est_id]);
        await reservation(type, id, "user");
        const pending = send(admin, `${url}/withdraw`).then(response => response);
        await reached; await db.owner.query("COMMIT");
        expect((await pending).status).toBe(409);
      } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
    });
  }
  it("allows an associated withdrawn route but rejects an incomplete route when publishing a ride", async () => {
    const admin = await login("admin"), id = await create(admin, "ride"), url = `${path("ride")}/${id}`;
    await db.owner.query("UPDATE public.routes SET rte_publication_status='withdrawn' WHERE rte_id=$1", [routeId]);
    await send(admin, `${url}/publish`).expect(200); await send(admin, `${url}/withdraw`).expect(200);
    await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1 AND rpt_point_role='arrival'", [routeId]);
    try { await send(admin, `${url}/publish`).expect(409); } finally {
      await db.owner.query("INSERT INTO public.route_points (rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude) VALUES ($1,30,'arrival',41,-4)", [routeId]);
    }
  });
});
