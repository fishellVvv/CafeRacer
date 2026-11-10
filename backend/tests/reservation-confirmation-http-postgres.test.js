import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { insertUser } from "../src/modules/users/users.repository.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";
import * as creditsRepository from "../src/modules/credits/credits.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I05.2/I05.4 / API-223–228,240 / parking confirmation HTTP with real PostgreSQL", () => {
  let db, restore, pool, store, app;
  const users = new Map(), sessions = new Set(), venues = [], blocks = [], accounts = [];
  const marker = "reservation-http-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia reserva HTTP 🔑";
  const email = label => `${marker}-${label}@example.test`;
  const endpoint = (id = blocks[0]) => `/api/v1/parking-blocks/${id}/reservations`;
  const startsAt = "2030-06-01T08:00:00.000001Z", endsAt = "2030-06-01T09:00:00.000002Z";
  const business = () => db.snapshot(["reservations", "credit_accounts", "credit_movements", "operation_records"]);

  async function login(label = "ordinary") {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const post = (context, path = endpoint(), body) => {
    const call = context.agent.post(path).set("Origin", origin).set("X-CSRF-Token", context.token);
    return body === undefined ? call : call.type("json").send(JSON.stringify(body));
  };
  function problem(response) {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.headers.location).toBeUndefined();
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status, title: expect.any(String), detail: expect.any(String) });
    expect(JSON.stringify(response.body)).not.toMatch(/SELECT |INSERT |division|password|rsv_|cmv_|stack/iu);
  }
  async function clearBusiness() {
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [[...users.values()]]);
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    for (let index = 0; index < 2; index++) venues.push((await db.owner.query(`INSERT INTO public.establishments
      (est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id`, [marker])).rows[0].est_id);
    const hash = await hashPassword(password);
    for (const label of ["ordinary", "other", "manager", "admin"]) {
      const id = await insertUser(db.owner, { name: label, lastName: "Reserva", phone: "+34 000", email: email(label) }, hash);
      users.set(label, id); await creditsRepository.insertUserCreditAccount(db.owner, id);
      accounts.push((await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [id])).rows[0].cac_id);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    // A manager reserves personally even outside the establishment they manage.
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [venues[1], users.get("manager")]);
    for (const [start, end, capacity] of [[startsAt, endsAt, 1], ["2030-06-02T08:00:00Z", "2030-06-02T09:00:00Z", 2]]) {
      blocks.push((await db.owner.query(`INSERT INTO public.parking_blocks
        (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
        VALUES ($1,$2,$3,$4,70,false) RETURNING pbl_id`, [venues[0], start, end, capacity])).rows[0].pbl_id);
    }
  });
  beforeEach(async () => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
    await db.owner.query("ROLLBACK"); await clearBusiness();
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
    await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=ANY($1::bigint[])", [venues]);
    await db.owner.query("UPDATE public.parking_blocks SET pbl_credit_cost=70 WHERE pbl_id=ANY($1::bigint[])", [blocks]);
    await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
    await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK"); await clearBusiness();
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [venues]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it.each([70, 0])("returns exactly ReservationDetail, Location and a real %i-credit confirmation without membership", async amount => {
    const context = await login();
    await db.owner.query("UPDATE public.parking_blocks SET pbl_credit_cost=$1 WHERE pbl_id=$2", [amount, blocks[0]]);
    if (!amount) await db.owner.query("UPDATE public.credit_accounts SET cac_balance=0 WHERE cac_usr_id=$1", [users.get("ordinary")]);
    const response = await post(context, endpoint(), amount ? undefined : {}).expect(201).expect("Cache-Control", "no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/json/u);
    expect(response.body).toEqual({ id: expect.stringMatching(/^[1-9]\d*$/u), resourceType: "parking", resourceId: blocks[0],
      establishmentId: venues[0], resourceTitle: null, startsAt, endsAt, status: "confirmed", creditsSpent: amount,
      confirmedAt: expect.any(String), cancelledAt: null, cancellationOrigin: null, canCancel: true });
    expect(new Date(response.body.confirmedAt).toISOString()).toBe(response.body.confirmedAt);
    expect(response.headers.location).toBe(`/api/v1/me/reservations/${response.body.id}`);
    expect((await db.owner.query("SELECT rsv_usr_id,rsv_credits_spent FROM public.reservations WHERE rsv_id=$1", [response.body.id])).rows)
      .toEqual([{ rsv_usr_id: users.get("ordinary"), rsv_credits_spent: amount }]);
    const account = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("ordinary")])).rows[0];
    expect(account.cac_balance).toBe(amount ? 100 - amount : 0);
    const movements = (await db.owner.query("SELECT cmv_rsv_id,cmv_amount,cmv_balance_after FROM public.credit_movements")).rows;
    expect(movements).toEqual(amount ? [{ cmv_rsv_id: response.body.id, cmv_amount: amount, cmv_balance_after: 30 }] : []);
    const availability = await context.agent.get(`/api/v1/establishments/${venues[0]}/parking-availability?date=2030-06-01`).expect(200);
    expect(availability.body.items[0]).toMatchObject({ availablePlaces: 0, acceptingReservations: false });
    expect(response.body.canCancel).toBe(true); // Personal deadline is independent of the remaining capacity.
    expect((await business()).data.operation_records.count).toBe(0);
  });

  it.each(["manager", "admin"])("lets %s reserve only for their own session, without a management-scope restriction", async label => {
    const context = await login(label), before = await business();
    problem(await post(context, endpoint(), { userId: users.get("other") }).expect(422));
    expect(await business()).toEqual(before);
    const response = await post(context).expect(201);
    expect((await db.owner.query("SELECT rsv_usr_id FROM public.reservations WHERE rsv_id=$1", [response.body.id])).rows[0].rsv_usr_id).toBe(users.get(label));
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(100);
  });

  it("rejects invalid identifiers, queries, content types and business bodies without effects", async () => {
    const context = await login(), before = await business();
    for (const id of ["0", "01", "9223372036854775808", "%XX"]) problem(await post(context, endpoint(id)).expect(400));
    problem(await post(context, endpoint() + "?page=1").expect(400));
    for (const body of [null, [], 1, "text", { creditCost: 0 }, { status: "confirmed" }, { establishmentId: venues[1] }, { places: 2 }]) {
      problem(await post(context, endpoint(), body).expect(422));
    }
    const field = await post(context, endpoint(), { "cost~/x": 0 }).expect(422);
    expect(field.body.errors).toEqual([{ source: "body", field: "/cost~0~1x", code: "unknown_field", detail: "Propiedad no admitida." }]);
    problem(await context.agent.post(endpoint()).set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send("{").expect(400));
    problem(await context.agent.post(endpoint()).set("Origin", origin).set("X-CSRF-Token", context.token).type("text").send("userId=1").expect(415));
    expect(await business()).toEqual(before);
  });

  it("requires authentication, active account, origin and session-bound CSRF", async () => {
    const context = await login(), anonymous = request.agent(app), other = await login("other");
    const token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken, before = await business();
    problem(await post({ agent: anonymous, token }).expect(401));
    problem(await context.agent.post(endpoint()).set("Origin", origin).expect(403));
    problem(await post({ ...context, token: other.token }).expect(403));
    problem(await context.agent.post(endpoint()).set("Origin", "https://foreign.test").set("X-CSRF-Token", context.token).expect(403));
    problem(await context.agent.post(endpoint()).set("X-CSRF-Token", context.token).expect(403));
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("ordinary")]);
    problem(await post(context).expect(403));
    expect(await business()).toEqual(before);
  });

  it("maps not-found, duplicate, full, insufficient-balance and unavailable outcomes to safe problems", async () => {
    const context = await login(), other = await login("other");
    problem(await post(context, endpoint("9223372036854775807")).expect(404));
    await post(context).expect(201);
    const beforeDuplicate = await business();
    problem(await post(context).expect(409)); problem(await post(other).expect(409));
    expect(await business()).toEqual(beforeDuplicate);
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=0 WHERE cac_usr_id=$1", [users.get("other")]);
    const beforeInsufficient = await business();
    problem(await post(other, endpoint(blocks[1])).expect(409)); expect(await business()).toEqual(beforeInsufficient);
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [venues[0]]);
    problem(await post(other, endpoint(blocks[1])).expect(409)); expect(await business()).toEqual(beforeInsufficient);
  });

  it("returns a safe 500 and rolls back when PostgreSQL fails after the real debit", async () => {
    const context = await login(), before = await business(), insert = creditsRepository.insertReservationConsumption;
    vi.spyOn(creditsRepository, "insertReservationConsumption").mockImplementationOnce(async (...args) => {
      await insert(...args); await args[0].query("SELECT 1/0");
    });
    problem(await post(context).expect(500)); expect(await business()).toEqual(before);
  });

  it("does not resave a session revoked while the HTTP confirmation is waiting for the holder lock", async () => {
    const context = await login(), waiting = Promise.withResolvers(), lock = usersRepository.lockAdministrationUsers;
    const sid = (await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("ordinary")])).rows[0].sid;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    await db.owner.query("BEGIN"); await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("ordinary")]);
    const result = post(context).then(response => response);
    try {
      const pid = await waiting.promise, deadline = performance.now() + 2000; let blocked = false;
      while (performance.now() < deadline) {
        blocked = (await db.application.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting;
        if (blocked) break;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      expect(blocked).toBe(true);
      await db.owner.query("DELETE FROM public.http_sessions WHERE sid=$1", [sid]); await db.owner.query("COMMIT");
    } finally { await db.owner.query("ROLLBACK"); }
    const response = await result; expect(response.status).toBe(401); problem(response);
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [sid])).rows).toEqual([]);
    expect((await business()).data.reservations.count).toBe(0);
  });
});
