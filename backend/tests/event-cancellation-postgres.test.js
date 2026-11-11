import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { consumeReservationCredits } from "../src/modules/credits/credits.service.js";
import { insertUserCreditAccount } from "../src/modules/credits/credits.repository.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";
import * as creditsRepository from "../src/modules/credits/credits.repository.js";
import * as establishmentsRepository from "../src/modules/establishments/establishments.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-202 event cancellation", () => {
  let db, restore, pool, store, app, fixtures;
  const users = new Map(), sessions = new Set(), events = [], accounts = [];
  const marker = `event-cancel-${randomUUID()}`, origin = "http://localhost:5173", password = "test password 123";
  const email = role => `${marker}-${role}@example.test`;
  const path = () => `/api/v1/establishments/${fixtures.venues.full.est_id}/events`;
  async function login(role) {
    const agent = request.agent(app);
    const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(role), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const send = (session, url, body) => {
    const req = session.agent.post(url).set("Origin", origin).set("X-CSRF-Token", session.token);
    return body === undefined ? req : req.send(body);
  };
  async function create(session, mode = "registered_users") {
    const result = await send(session, path(), { title: marker, description: "Event", startsAt: "2099-04-02T12:00:00Z",
      expectedEndAt: "2099-04-02T14:00:00Z", accessMode: mode, ...(mode === "informational" ? {} : {
        capacity: 5, creditCost: 19, registrationStartsAt: "2019-01-01T00:00:00Z", registrationEndsAt: "2019-12-01T00:00:00Z" }) }).expect(201);
    events.push(result.body.id); return result.body.id;
  }
  async function reserve(eventId, user, cost) {
    await db.application.query("BEGIN");
    try {
      const row = (await db.application.query(`INSERT INTO public.reservations
        (rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',$4) RETURNING rsv_id`,
      [users.get(user), eventId, fixtures.venues.full.est_id, cost])).rows[0];
      await consumeReservationCredits(db.application, row.rsv_id); await db.application.query("COMMIT"); return row.rsv_id;
    } catch (error) { await db.application.query("ROLLBACK"); throw error; }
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
    for (const role of ["admin", "manager", "user", "free", "previous"]) {
      const id = await usersRepository.insertUser(db.owner, { name: "Test", lastName: "Cancellation", phone: "+34 000", email: email(role) }, hash);
      users.set(role, id); await insertUserCreditAccount(db.owner, id);
      accounts.push((await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [id])).rows[0].cac_id);
    }
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2",
      [fixtures.venues.full.est_id, users.get("manager")]);
  }, 20000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [events]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });
  it("cancels an unpublished event without reservations and prevents repeats", async () => {
    const manager = await login("manager"), id = await create(manager, "informational"), url = `${path()}/${id}/cancel`;
    const res = await send(manager, url).expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toMatchObject({ id, cancelled: true, publicationStatus: "unpublished" });
    await send(manager, url).expect(409);
    const audit = await db.owner.query("SELECT orc_operation_type FROM public.operation_records WHERE orc_evt_id=$1 ORDER BY orc_id", [id]);
    expect(audit.rows.map(row => row.orc_operation_type)).toEqual(["create", "cancel"]);
  });
  it("refunds actual historical consumption once, preserves cancelled history and leaves free reservations without movements", async () => {
    const admin = await login("admin"), id = await create(admin), url = `${path()}/${id}`;
    await send(admin, `${url}/publish`).expect(200);
    const charged = await reserve(id, "user", 13), free = await reserve(id, "free", 0), old = await reserve(id, "previous", 0);
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_id=$1", [old]);
    const before = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_id=$1", [old])).rows[0];
    const response = await send(admin, `${url}/cancel`).expect(200);
    expect(response.body).toMatchObject({ cancelled: true, publicationStatus: "published", availablePlaces: 5 });
    expect((await request(app).get(`/api/v1/events/${id}`).expect(200)).body.cancelled).toBe(true);
    const reservations = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_evt_id=$1 ORDER BY rsv_id", [id])).rows;
    expect(reservations.find(row => row.rsv_id === old)).toEqual(before);
    for (const row of reservations.filter(row => row.rsv_id !== old)) expect(row).toMatchObject({ rsv_status: "cancelled", rsv_cancellation_origin: "resource_cancellation", rsv_usr_cancelled_by_id: null });
    const moves = (await db.owner.query("SELECT * FROM public.credit_movements WHERE cmv_rsv_id=ANY($1::bigint[]) ORDER BY cmv_id", [[charged, free, old]])).rows;
    expect(moves).toHaveLength(2);
    expect(moves[0]).toMatchObject({ cmv_operation_type: "reservation_consumption", cmv_amount: 13 });
    expect(moves[1]).toMatchObject({ cmv_operation_type: "reservation_refund", cmv_amount: 13, cmv_cac_id: moves[0].cmv_cac_id, cmv_cmv_original_consumption_id: moves[0].cmv_id });
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$1", [moves[0].cmv_cac_id])).rows[0].cac_balance).toBe(100);
    await send(admin, `${url}/cancel`).expect(409);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1", [charged])).rows[0].n).toBe(2);
  });
  it("enforces deadlines and accepts cancellation after start before end", async () => {
    const admin = await login("admin"), ongoing = await create(admin), ended = await create(admin);
    await db.owner.query("UPDATE public.events SET evt_starts_at='2020-01-01T00:00:00Z' WHERE evt_id=$1", [ongoing]);
    await send(admin, `${path()}/${ongoing}/cancel`).expect(200);
    await db.owner.query("UPDATE public.events SET evt_starts_at='2019-12-02T00:00:00Z',evt_expected_end_at=clock_timestamp() WHERE evt_id=$1", [ended]);
    await send(admin, `${path()}/${ended}/cancel`).expect(409);
  });
  it("checks role, context, session, CSRF and empty body", async () => {
    const manager = await login("manager"), admin = await login("admin"), user = await login("user"), id = await create(manager), url = `${path()}/${id}/cancel`;
    await user.agent.post(url).set("Origin", origin).set("X-CSRF-Token", user.token).expect(403);
    await manager.agent.post(url).set("Origin", origin).expect(403);
    await send(manager, url, { cancelled: true }).expect(422);
    await send(admin, `${path()}/bad/cancel`).expect(400);
    await send(admin, `/api/v1/establishments/${fixtures.venues.inactive.est_id}/events/${id}/cancel`).expect(404);
    const anonymous = request.agent(app);
    const anonymousToken = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await anonymous.post(url).set("Origin", origin).set("X-CSRF-Token", anonymousToken).expect(401);
    await manager.agent.post(url).set("Origin", "http://example.test").set("X-CSRF-Token", manager.token).expect(403);
    await send(manager, url, {}).expect(200);
  });
  for (const failure of ["audit", "refund"]) it(`rolls back all effects when ${failure} fails`, async () => {
    const admin = await login("admin"), id = await create(admin), reservationId = await reserve(id, "user", 7);
    const spy = failure === "audit" ? vi.spyOn(auditRepository, "insertEventCancellation").mockRejectedValueOnce(new Error("audit"))
      : vi.spyOn(creditsRepository, "insertReservationRefund").mockRejectedValueOnce(new Error("refund"));
    try { await send(admin, `${path()}/${id}/cancel`).expect(500); } finally { spy.mockRestore(); }
    expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.cancelled).toBe(false);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [reservationId])).rows[0].rsv_status).toBe("confirmed");
    const m = (await db.owner.query("SELECT cmv_operation_type,cmv_cac_id FROM public.credit_movements WHERE cmv_rsv_id=$1", [reservationId])).rows;
    expect(m).toHaveLength(1); expect(m[0].cmv_operation_type).toBe("reservation_consumption");
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$1", [m[0].cmv_cac_id])).rows[0].cac_balance).toBe(93);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_evt_id=$1 AND orc_operation_type='cancel'", [id])).rows[0].n).toBe(0);
    // Restore the holder's balance via the same legitimate cancellation for subsequent cases.
    await send(admin, `${path()}/${id}/cancel`).expect(200);
  });
  it("rolls back an earlier refund when a later account movement fails", async () => {
    const admin = await login("admin"), id = await create(admin);
    const first = await reserve(id, "user", 7), second = await reserve(id, "free", 9);
    const original = creditsRepository.insertReservationRefund; let calls = 0;
    const spy = vi.spyOn(creditsRepository, "insertReservationRefund").mockImplementation((...args) => {
      if (++calls === 2) throw new Error("second refund failed");
      return original(...args);
    });
    try { await send(admin, `${path()}/${id}/cancel`).expect(500); } finally { spy.mockRestore(); }
    expect(calls).toBe(2);
    expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.cancelled).toBe(false);
    const reservations = (await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=ANY($1::bigint[])", [[first, second]])).rows;
    expect(reservations.map(row => row.rsv_status)).toEqual(["confirmed", "confirmed"]);
    const moves = (await db.owner.query("SELECT cmv_operation_type FROM public.credit_movements WHERE cmv_rsv_id=ANY($1::bigint[])", [[first, second]])).rows;
    expect(moves).toHaveLength(2); expect(moves.every(row => row.cmv_operation_type === "reservation_consumption")).toBe(true);
    const balances = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) ORDER BY cac_balance", [[users.get("user"), users.get("free")]])).rows;
    expect(balances.map(row => row.cac_balance)).toEqual([91, 93]);
    await send(admin, `${path()}/${id}/cancel`).expect(200);
  });
  it("serializes simultaneous cancellations without duplicate refunds", async () => {
    const admin = await login("admin"), manager = await login("manager"), id = await create(admin), reservationId = await reserve(id, "user", 11);
    const results = await Promise.all([send(admin, `${path()}/${id}/cancel`), send(manager, `${path()}/${id}/cancel`)]);
    expect(results.map(result => result.status).sort()).toEqual([200, 409]);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'", [reservationId])).rows[0].n).toBe(1);
  });
  it("revalidates the deadline after waiting for an establishment lock", async () => {
    const admin = await login("admin"), id = await create(admin);
    let signal; const reached = new Promise(resolve => { signal = resolve; }); const original = establishmentsRepository.lockEstablishment;
    const spy = vi.spyOn(establishmentsRepository, "lockEstablishment").mockImplementation((...args) => { const result = original(...args); signal(); return result; });
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR UPDATE", [fixtures.venues.full.est_id]);
      await db.owner.query("UPDATE public.events SET evt_starts_at='2019-12-02T00:00:00Z',evt_expected_end_at=clock_timestamp() WHERE evt_id=$1", [id]);
      const pending = send(admin, `${path()}/${id}/cancel`).then(response => response);
      await reached; await db.owner.query("COMMIT"); expect((await pending).status).toBe(409);
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; } finally { spy.mockRestore(); }
  });
});
