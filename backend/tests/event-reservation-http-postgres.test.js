import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { insertUser } from "../src/modules/users/users.repository.js";
import * as credits from "../src/modules/credits/credits.repository.js";
import * as reservations from "../src/modules/reservations/reservations.repository.js";
import * as establishments from "../src/modules/establishments/establishments.repository.js";
import * as usersRepository from "../src/modules/users/users.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("event reservation HTTP with PostgreSQL", () => {
  let db, restore, pool, store, app, venue, membership, membershipRequest;
  const users = new Map(), sessions = new Set(), events = [], accounts = [];
  const marker = `event-reservation-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia reservas 🔑";
  const email = label => `${marker}-${label}@example.test`;
  async function login(label) { const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken }; }
  const post = (session, url, body) => { const call = session.agent.post(url).set("Origin", origin).set("X-CSRF-Token", session.token); return body === undefined ? call : call.send(body); };
  const url = id => `/api/v1/events/${id}/reservations`;
  async function event(mode = "registered_users", cost = 12, capacity = 3) {
    const id = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled,evt_capacity,evt_credit_cost,evt_registration_starts_at,evt_registration_ends_at)
      VALUES ($1,$2,'Evento','2099-01-03T12:00Z','2099-01-03T14:00Z',$3,'published',false,$4,$5,$6,$7) RETURNING evt_id`,
    [venue, marker, mode, mode === "informational" ? null : capacity, mode === "informational" ? null : cost, mode === "informational" ? null : "2020-01-01T00:00Z", mode === "informational" ? null : "2099-01-03T10:00Z"])).rows[0].evt_id; events.push(id); return id;
  }
  async function waitForSignal(promise) {
    let timer;
    try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Expected operation was not reached")), 4000); })]); }
    finally { clearTimeout(timer); }
  }
  async function waitForLock(pid) {
    const deadline = performance.now() + 3000;
    while (performance.now() < deadline) {
      if ((await db.owner.query("SELECT cardinality(pg_blocking_pids($1)) > 0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app); ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store); store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    venue = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id", [marker])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const name of ["member", "user", "other", "admin"]) { const id = await insertUser(db.owner, { name, lastName: "Test", phone: "+34 000", email: email(name) }, hash); users.set(name, id); await credits.insertUserCreditAccount(db.owner, id); }
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
    accounts.push(...(await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]])).rows.map(row => row.cac_id));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    membership = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get("member")])).rows[0].mbr_id;
    membershipRequest = (await db.owner.query(`INSERT INTO public.membership_requests(mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
      mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
      VALUES ($1,'monthly','confirmed','2020-01-01T12:00Z','2020-01-01T12:00Z',$2,1,1,'2020-01-01T12:00Z','2020-01-01','2020-02-01',1,10,10,10) RETURNING mrq_id`, [users.get("member"), users.get("admin")])).rows[0].mrq_id;
    await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
      VALUES ($1,$2,'monthly',(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date-1,(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')+interval '1 month')::date)`, [membership, membershipRequest]);
  }, 30000);
  afterAll(async () => {
    try { await store?.close(); await pool?.end(); if (db?.before) {
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [events]);
      await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
      await db.owner.query("DELETE FROM public.reservations WHERE rsv_evt_id=ANY($1::bigint[])", [events]);
      await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [events]);
      await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=$1", [membership]);
      await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=$1", [membershipRequest]);
      await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=$1", [membership]);
      await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
      await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
      await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
      await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [venue]);
      await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
    } } finally { restore?.(); await db?.close(); }
  }, 30000);
  it("confirms a paid event for a registered user and preserves historical cost", async () => {
    const id = await event(), user = await login("user"), response = await post(user, url(id)).expect(201).expect("Cache-Control", "no-store");
    expect(response.body).toMatchObject({ resourceType: "event", resourceId: id, establishmentId: venue, resourceTitle: marker, creditsSpent: 12, status: "confirmed", canCancel: true });
    expect(Object.keys(response.body)).toHaveLength(13); expect(response.headers.location).toBe(`/api/v1/me/reservations/${response.body.id}`);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("user")])).rows[0].cac_balance).toBe(88);
    expect((await db.owner.query("SELECT cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1", [response.body.id])).rows[0].cmv_amount).toBe(12);
    await post(user, url(id)).expect(409);
    const admin = await login("admin");
    await admin.agent.patch(`/api/v1/establishments/${venue}/events/${id}`).set("Origin", origin).set("X-CSRF-Token", admin.token).send({ creditCost: 13 }).expect(409);
    expect((await db.owner.query("SELECT evt_credit_cost FROM public.events WHERE evt_id=$1", [id])).rows[0].evt_credit_cost).toBe(12);
  });
  it("requires membership for exclusive events and creates no movement for free places", async () => {
    const id = await event("active_members", 0), user = await login("other"), member = await login("member");
    await post(user, url(id)).expect(403); const result = await post(member, url(id)).expect(201); expect(result.body.creditsSpent).toBe(0);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1", [result.body.id])).rows[0].n).toBe(0);
  });
  it("rejects informational, withdrawn, cancelled and unavailable events and invalid requests", async () => {
    const user = await login("other"), info = await event("informational"), hidden = await event(), cancelled = await event(), id = await event();
    await db.owner.query("UPDATE public.events SET evt_publication_status='withdrawn' WHERE evt_id=$1", [hidden]);
    await db.owner.query("UPDATE public.events SET evt_cancelled=true WHERE evt_id=$1", [cancelled]);
    await post(user, url(info)).expect(409); await post(user, url(hidden)).expect(404); await post(user, url(cancelled)).expect(409);
    await post(user, url(id), { userId: users.get("member") }).expect(422); await post(user, url("01")).expect(400);
    await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [venue]);
    try { await post(user, url(id)).expect(409); } finally { await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=$1", [venue]); }
  });
  it("enforces registration deadlines and capacity", async () => {
    const user = await login("other"), member = await login("member"), id = await event("registered_users", 0, 1);
    await db.owner.query("UPDATE public.events SET evt_registration_starts_at=clock_timestamp()+interval '1 day' WHERE evt_id=$1", [id]);
    await post(user, url(id)).expect(409);
    await db.owner.query("UPDATE public.events SET evt_registration_starts_at='2020-01-01T00:00Z',evt_registration_ends_at=clock_timestamp()-interval '1 second' WHERE evt_id=$1", [id]);
    await post(user, url(id)).expect(409);
    await db.owner.query("UPDATE public.events SET evt_registration_ends_at='2099-01-03T10:00Z' WHERE evt_id=$1", [id]);
    await post(user, url(id)).expect(201); await post(member, url(id)).expect(409);
  });
  it("rolls back insufficient credits and a failed credit movement", async () => {
    const user = await login("other"), id = await event("registered_users", 200);
    await post(user, url(id)).expect(409);
    await db.owner.query("UPDATE public.events SET evt_credit_cost=5 WHERE evt_id=$1", [id]);
    const spy = vi.spyOn(credits, "insertReservationConsumption").mockRejectedValueOnce(new Error("fallo"));
    try { await post(user, url(id)).expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_evt_id=$1", [id])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(100);
  });
  it("coordinates concurrent confirmation and full event cancellation", async () => {
    const user = await login("other"), admin = await login("admin"), id = await event("registered_users", 5);
    const [confirmation, cancellation] = await Promise.all([post(user, url(id)), post(admin, `/api/v1/establishments/${venue}/events/${id}/cancel`)]);
    expect([201, 409]).toContain(confirmation.status); expect(cancellation.status).toBe(200);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_evt_id=$1 AND rsv_status='confirmed'", [id])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(100);
  });
  it("serializes concurrent attempts for the last place", async () => {
    const first = await login("user"), second = await login("other"), id = await event("registered_users", 0, 1);
    const responses = await Promise.all([post(first, url(id)), post(second, url(id))]);
    expect(responses.map(response => response.status).sort()).toEqual([201, 409]);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_evt_id=$1 AND rsv_status='confirmed'", [id])).rows[0].n).toBe(1);
  });
  it("calculates the voluntary cancellation deadline independently of registration", async () => {
    const user = await login("other"), id = await event("registered_users", 0);
    await db.owner.query(`UPDATE public.events SET evt_starts_at=clock_timestamp()+interval '2 hours',
      evt_expected_end_at=clock_timestamp()+interval '4 hours', evt_registration_ends_at=clock_timestamp()+interval '1 hour' WHERE evt_id=$1`, [id]);
    expect((await post(user, url(id)).expect(201)).body.canCancel).toBe(false);
  });
  it("requires session, active account, CSRF and origin", async () => {
    const id = await event("registered_users", 0), user = await login("other"), anonymous = request.agent(app);
    const token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await post({ agent: anonymous, token }, url(id)).expect(401);
    await user.agent.post(url(id)).set("Origin", origin).expect(403);
    await user.agent.post(url(id)).set("Origin", "https://foreign.test").set("X-CSRF-Token", user.token).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("other")]);
    try { await post(user, url(id)).expect(403); } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("other")]); }
  });

  it("rechecks event membership after a real holder lock wait", async () => {
    const member = await login("member"), id = await event("active_members", 0), waiting = Promise.withResolvers();
    const lock = usersRepository.lockAdministrationUsers;
    const spy = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    await db.owner.query("BEGIN");
    let confirmation;
    try {
      await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("member")]);
      confirmation = post(member, url(id)).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
      await db.owner.query(`UPDATE public.membership_periods SET
        mpe_start_date=(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')-interval '1 month')::date,
        mpe_end_date=date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date WHERE mpe_mbr_id=$1`, [membership]);
      await db.owner.query("COMMIT");
      expect((await confirmation).status).toBe(403);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_evt_id=$1", [id])).rows[0].n).toBe(0);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_cac_id=$1", [accounts[0]])).rows[0].n).toBe(0);
    } finally { await db.owner.query("ROLLBACK"); spy.mockRestore(); if (confirmation) await confirmation; }
  });
  it("prevents an event cost edit after waiting for a concurrent confirmation", async () => {
    const user = await login("other"), admin = await login("admin"), id = await event("registered_users", 5);
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservations.insertEventReservation, lock = establishments.lockEstablishment;
    const insertSpy = vi.spyOn(reservations, "insertEventReservation").mockImplementationOnce(async (...args) => {
      const row = await insert(...args); held.resolve(); await release.promise; return row;
    });
    let calls = 0;
    const lockSpy = vi.spyOn(establishments, "lockEstablishment").mockImplementation(async (...args) => {
      if (++calls === 1) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const confirmation = post(user, url(id)).then(result => result); let editing;
    try {
      await waitForSignal(held.promise);
      editing = admin.agent.patch(`/api/v1/establishments/${venue}/events/${id}`).set("Origin", origin).set("X-CSRF-Token", admin.token).send({ creditCost: 6 }).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      const result = await confirmation; expect(result.status).toBe(201); expect((await editing).status).toBe(409);
      expect((await db.owner.query("SELECT evt_credit_cost FROM public.events WHERE evt_id=$1", [id])).rows[0].evt_credit_cost).toBe(5);
      expect((await db.owner.query("SELECT cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1", [result.body.id])).rows[0].cmv_amount).toBe(5);
    } finally { insertSpy.mockRestore(); lockSpy.mockRestore(); }
  });

  it("coordinates a confirmed event with full cancellation after an observed lock wait", async () => {
    const user = await login("other"), admin = await login("admin"), id = await event("registered_users", 6);
    const before = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance;
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservations.insertEventReservation, lock = establishments.lockEstablishment;
    const insertSpy = vi.spyOn(reservations, "insertEventReservation").mockImplementationOnce(async (...args) => {
      const row = await insert(...args); held.resolve(); await release.promise; return row;
    });
    const lockSpy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    const confirmation = post(user, url(id)).then(result => result); let cancellation;
    try {
      await waitForSignal(held.promise);
      cancellation = post(admin, `/api/v1/establishments/${venue}/events/${id}/cancel`).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      const result = await confirmation; expect(result.status).toBe(201); expect((await cancellation).status).toBe(200);
      expect((await db.owner.query("SELECT rsv_status,rsv_cancellation_origin FROM public.reservations WHERE rsv_id=$1", [result.body.id])).rows[0])
        .toEqual({ rsv_status: "cancelled", rsv_cancellation_origin: "resource_cancellation" });
      expect((await db.owner.query("SELECT cmv_operation_type,cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [result.body.id])).rows)
        .toEqual([{ cmv_operation_type: "reservation_consumption", cmv_amount: 6 }, { cmv_operation_type: "reservation_refund", cmv_amount: 6 }]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(before);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_evt_id=$1 AND orc_operation_type='cancel'", [id])).rows[0].n).toBe(1);
    } finally { insertSpy.mockRestore(); lockSpy.mockRestore(); }
  });

});
