import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import { insertUser } from "../src/modules/users/users.repository.js";
import { consumeReservationCredits } from "../src/modules/credits/credits.service.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";
import * as reservationRepository from "../src/modules/reservations/reservations.repository.js";
import * as credits from "../src/modules/credits/credits.repository.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as establishments from "../src/modules/establishments/establishments.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("account deactivation HTTP with PostgreSQL", () => {
  let db, restore, pool, store, app, venue, route;
  const memberships = [], membershipRequests = [], extraEvents = [], blocks = [];
  const users = new Map(), sessions = new Set(), rides = [], accounts = [];
  const marker = `account-deactivate-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia reservas 🔑";
  const email = label => `${marker}-${label}@example.test`;
  async function login(label) { const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken }; }
  async function ride(cost = 12, capacity = 3) {
    const id = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'Plaza','2099-01-03T12:00Z','2099-01-03T14:00Z',$4,$5,'2020-01-01T00:00Z','2099-01-03T10:00Z','published',false) RETURNING ord_id`, [venue, route, marker, capacity, cost])).rows[0].ord_id; rides.push(id); return id;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app); ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store); store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    venue = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id", [marker])).rows[0].est_id;
    const hash = await hashPassword(password);
    for (const name of ["member", "user", "other", "admin", "manager"]) { const id = await insertUser(db.owner, { name, lastName: "Test", phone: "+34 000", email: email(name) }, hash); users.set(name, id); await credits.insertUserCreditAccount(db.owner, id); }
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]]);
    accounts.push(...(await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users.values()]])).rows.map(row => row.cac_id));
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [venue, users.get("manager")]);
    route = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ($1,'easy','linear','withdrawn') RETURNING rte_id", [marker])).rows[0].rte_id;
    await db.owner.query("INSERT INTO public.route_points(rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude) VALUES ($1,10,'departure',40,-3),($1,30,'arrival',41,-4)", [route]);
    for (const name of ["member", "other"]) {
      const membership = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get(name)])).rows[0].mbr_id; memberships.push(membership);
      const membershipRequest = (await db.owner.query(`INSERT INTO public.membership_requests(mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
        mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
        VALUES ($1,'monthly','confirmed','2020-01-01T12:00Z','2020-01-01T12:00Z',$2,1,1,'2020-01-01T12:00Z','2020-01-01','2020-02-01',1,10,10,10) RETURNING mrq_id`, [users.get(name), users.get("admin")])).rows[0].mrq_id; membershipRequests.push(membershipRequest);
      await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
        VALUES ($1,$2,'monthly',(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date-1,(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')+interval '1 month')::date)`, [membership, membershipRequest]);
    }
  }, 30000);
  afterAll(async () => {
    try { await store?.close(); await pool?.end(); if (db?.before) {
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_usr_id=ANY($1::bigint[])", [[...users.values()]]);
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_rsv_id IN (SELECT rsv_id FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[]))", [[...users.values()]]);
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_ord_id=ANY($1::bigint[])", [rides]);
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_evt_id=ANY($1::bigint[])", [extraEvents]);
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_cmv_id IN (SELECT cmv_id FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[]))", [accounts]);
      await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
      await db.owner.query("DELETE FROM public.reservations WHERE rsv_ord_id=ANY($1::bigint[])", [rides]);
      await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rides]);
      await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [[...users.values()]]);
      await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [extraEvents]);
      await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
      await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1", [route]);
      await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [route]);
      await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=ANY($1::bigint[])", [memberships]);
      await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=ANY($1::bigint[])", [membershipRequests]);
      await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=ANY($1::bigint[])", [memberships]);
      await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
      await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
      await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
      await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [venue]);
      await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
    } } finally { restore?.(); await db?.close(); }
  }, 30000);
  async function reserve(type, cost = 0, label = "user") {
    let id;
    if (type === "ride") id = await ride(cost);
    if (type === "event") { id = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled,evt_capacity,evt_credit_cost,evt_registration_starts_at,evt_registration_ends_at)
      VALUES ($1,$2,'Fixture','2099-01-03T12:00Z','2099-01-03T14:00Z','registered_users','published',false,5,$3,'2020-01-01T00:00Z','2099-01-03T10:00Z') RETURNING evt_id`, [venue, marker, cost])).rows[0].evt_id; extraEvents.push(id); }
    if (type === "parking") { id = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2099-01-03T12:00Z'::timestamptz + $3::integer * interval '1 day','2099-01-03T14:00Z'::timestamptz + $3::integer * interval '1 day',5,$2,false) RETURNING pbl_id`, [venue, cost, blocks.length])).rows[0].pbl_id; blocks.push(id); }
    const col = { ride: "rsv_ord_id", event: "rsv_evt_id", parking: "rsv_pbl_id" }[type];
    await db.application.query("BEGIN");
    try { const reservation = (await db.application.query(`INSERT INTO public.reservations(rsv_usr_id,${col},rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,clock_timestamp(),'confirmed',$4) RETURNING rsv_id`, [users.get(label), id, venue, cost])).rows[0].rsv_id;
      await consumeReservationCredits(db.application, reservation); await db.application.query("COMMIT"); return { id, reservation };
    } catch (error) { await db.application.query("ROLLBACK"); throw error; }
  }
  const deactivate = (session, name, body) => {
    const req = session.agent.post(`/api/v1/admin/users/${users.get(name)}/deactivate`).set("Origin", origin).set("X-CSRF-Token", session.token);
    return body === undefined ? req : req.send(body);
  };
  const activate = (session, name) => session.agent.post(`/api/v1/admin/users/${users.get(name)}/activate`).set("Origin", origin).set("X-CSRF-Token", session.token);
  const balance = async name => (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get(name)])).rows[0].cac_balance;
  async function waitForLock(pid) {
    const deadline = performance.now() + 3000;
    while (performance.now() < deadline) {
      if ((await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }
  async function waitForSignal(promise) {
    let timer;
    try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Expected operation was not reached")), 4000); })]); }
    finally { clearTimeout(timer); }
  }
  it("enforces authorization and invalidates sessions without changing historical data", async () => {
    const admin = await login("admin"), manager = await login("manager"), user = await login("user"), second = await login("user");
    await deactivate(manager, "user").expect(403);
    await admin.agent.post(`/api/v1/admin/users/${users.get("user")}/deactivate`).set("Origin", origin).expect(403);
    await deactivate(admin, "user", { extra: true }).expect(422);
    await admin.agent.post(`/api/v1/admin/users/${users.get("user")}/deactivate`).set("Origin", "https://foreign.test").set("X-CSRF-Token", admin.token).expect(403);
    const anonymous = request.agent(app), token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await anonymous.post(`/api/v1/admin/users/${users.get("user")}/deactivate`).set("Origin", origin).set("X-CSRF-Token", token).expect(401);
    await deactivate(admin, "admin").expect(409);
    await admin.agent.post("/api/v1/admin/users/9223372036854775807/deactivate").set("Origin", origin).set("X-CSRF-Token", admin.token).expect(404);
    const result = await deactivate(admin, "user", {}).expect(200).expect("Cache-Control", "no-store");
    expect(result.body).toMatchObject({ id: users.get("user"), active: false });
    expect((await db.owner.query("SELECT count(*)::int n FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("user")])).rows[0].n).toBe(0);
    await user.agent.get("/api/v1/me/reservations").expect(401); await second.agent.get("/api/v1/me/reservations").expect(401);
    await deactivate(admin, "user").expect(409);
    const audits = (await db.owner.query("SELECT orc_operation_type FROM public.operation_records WHERE orc_usr_id=$1 ORDER BY orc_id", [users.get("user")])).rows;
    expect(audits.map(row => row.orc_operation_type)).toEqual(["deactivate"]);
    await activate(admin, "user").expect(200);
  });
  it("cancels future reservations of all types and keeps ongoing and cancelled history unchanged", async () => {
    const admin = await login("admin"), user = await login("user"), before = await balance("user");
    const event = await reserve("event", 7), ride = await reserve("ride", 11), parking = await reserve("parking", 0), ongoing = await reserve("event", 0), ended = await reserve("event", 0), old = await reserve("event", 0);
    await db.owner.query(`UPDATE public.events SET evt_starts_at=clock_timestamp()-interval '1 hour', evt_expected_end_at=clock_timestamp()+interval '1 hour',
      evt_registration_ends_at=clock_timestamp()-interval '2 hours' WHERE evt_id=$1`, [ongoing.id]);
    await db.owner.query(`UPDATE public.events SET evt_starts_at='2021-01-01T12:00Z', evt_expected_end_at='2021-01-01T14:00Z',
      evt_registration_ends_at='2021-01-01T10:00Z' WHERE evt_id=$1`, [ended.id]);
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_id=$1", [old.reservation]);
    const historical = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_id=ANY($1::bigint[]) ORDER BY rsv_id", [[ongoing.reservation,ended.reservation,old.reservation]])).rows;
    expect(await balance("user")).toBe(before-18);
    await deactivate(admin, "user").expect(200);
    const rows = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_id=ANY($1::bigint[]) ORDER BY rsv_id", [[event.reservation,ride.reservation,parking.reservation,ongoing.reservation,ended.reservation,old.reservation]])).rows;
    expect(rows.filter(row => [ongoing.reservation,ended.reservation,old.reservation].includes(row.rsv_id))).toEqual(historical);
    for (const row of rows.filter(row => [event.reservation,ride.reservation,parking.reservation].includes(row.rsv_id)))
      expect(row).toMatchObject({ rsv_status: "cancelled", rsv_cancellation_origin: "account_deactivation", rsv_usr_cancelled_by_id: null });
    const moves = (await db.owner.query("SELECT cmv_operation_type,cmv_amount,cmv_rsv_id FROM public.credit_movements WHERE cmv_rsv_id=ANY($1::bigint[]) ORDER BY cmv_id", [[event.reservation,ride.reservation,parking.reservation]])).rows;
    expect(moves.filter(row => row.cmv_operation_type === "reservation_refund").map(row => row.cmv_amount).sort((a,b) => a-b)).toEqual([7,11]);
    expect(moves.filter(row => row.cmv_rsv_id === parking.reservation)).toHaveLength(0);
    expect(await balance("user")).toBe(before);
    await user.agent.get("/api/v1/me/reservations").expect(401);
    await activate(admin, "user").expect(200);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [event.reservation])).rows[0].rsv_status).toBe("cancelled");
  });
  for (const failure of ["refund", "audit"]) it(`rolls back reservations, credits and sessions when ${failure} fails`, async () => {
    const admin = await login("admin"), target = await login("other"), { reservation } = await reserve("event", 5, "other"), before = await balance("other");
    const priorAudit = (await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_usr_id=$1", [users.get("other")])).rows[0].n;
    const spy = failure === "refund" ? vi.spyOn(credits, "insertReservationRefund").mockRejectedValueOnce(new Error("refund")) : vi.spyOn(auditRepository, "insertUserOperation").mockRejectedValueOnce(new Error("audit"));
    try { await deactivate(admin, "other").expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT usr_active FROM public.users WHERE usr_id=$1", [users.get("other")])).rows[0].usr_active).toBe(true);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [reservation])).rows[0].rsv_status).toBe("confirmed");
    expect(await balance("other")).toBe(before);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_usr_id=$1", [users.get("other")])).rows[0].n).toBe(priorAudit);
    await target.agent.get("/api/v1/me/reservations").expect(200);
    await deactivate(admin, "other").expect(200); await activate(admin, "other").expect(200);
  });
  it("protects concurrent administrators from deactivating one another", async () => {
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("other")]);
    const admin = await login("admin"), other = await login("other");
    const results = await Promise.all([deactivate(admin, "other"), deactivate(other, "admin")]);
    expect(results.filter(row => row.status === 200)).toHaveLength(1);
    expect([401,403,409]).toContain(results.find(row => row.status !== 200).status);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.users WHERE usr_id=ANY($1::bigint[]) AND usr_active AND usr_administrative_role='general_administrator'", [[users.get("admin"),users.get("other")]])).rows[0].n).toBe(1);
    if (results[0].status === 200) await activate(admin, "other").expect(200); else await activate(other, "admin").expect(200);
    await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL WHERE usr_id=$1", [users.get("other")]);
  });
  it("restarts root discovery after waiting for an event confirmation", async () => {
    const admin = await login("admin"), user = await login("user");
    const fixture = await reserve("event", 5, "manager");
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservationRepository.insertEventReservation, lock = usersRepository.lockAdministrationUsers;
    const insertSpy = vi.spyOn(reservationRepository, "insertEventReservation").mockImplementationOnce(async (...args) => {
      const row = await insert(...args); held.resolve(); await release.promise; return row;
    });
    let calls = 0;
    const lockSpy = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (++calls === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const before = await balance("user");
    const confirmation = user.agent.post(`/api/v1/events/${fixture.id}/reservations`).set("Origin", origin).set("X-CSRF-Token", user.token).then(result => result); let disabling;
    try { await waitForSignal(held.promise); disabling = deactivate(admin, "user").then(result => result); await waitForLock(await waitForSignal(waiting.promise)); }
    finally { release.resolve(); }
    try {
      const confirmed = await confirmation; expect(confirmed.status).toBe(201); expect((await disabling).status).toBe(200);
      expect((await db.owner.query("SELECT rsv_status,rsv_cancellation_origin FROM public.reservations WHERE rsv_id=$1", [confirmed.body.id])).rows[0])
        .toEqual({ rsv_status: "cancelled", rsv_cancellation_origin: "account_deactivation" });
      expect(await balance("user")).toBe(before);
      expect((await db.owner.query("SELECT cmv_operation_type,cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [confirmed.body.id])).rows)
        .toEqual([{ cmv_operation_type: "reservation_consumption", cmv_amount: 5 }, { cmv_operation_type: "reservation_refund", cmv_amount: 5 }]);
      await activate(admin, "user").expect(200);
    } finally { insertSpy.mockRestore(); lockSpy.mockRestore(); }
  });
  it("coordinates full event cancellation after the deactivation has cancelled its reservation", async () => {
    const admin = await login("admin"), { id, reservation } = await reserve("event", 8, "other"), before = await balance("other");
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const cancel = reservationRepository.cancelAccountReservations, lock = establishments.lockEstablishment;
    const cancelSpy = vi.spyOn(reservationRepository, "cancelAccountReservations").mockImplementationOnce(async (...args) => {
      const rows = await cancel(...args); held.resolve(); await release.promise; return rows;
    });
    const lockSpy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    const disabling = deactivate(admin, "other").then(result => result); let full;
    try {
      await waitForSignal(held.promise);
      full = admin.agent.post(`/api/v1/establishments/${venue}/events/${id}/cancel`).set("Origin", origin).set("X-CSRF-Token", admin.token).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      expect((await disabling).status).toBe(200); expect((await full).status).toBe(200);
      expect((await db.owner.query("SELECT rsv_cancellation_origin FROM public.reservations WHERE rsv_id=$1", [reservation])).rows[0].rsv_cancellation_origin).toBe("account_deactivation");
      expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'", [reservation])).rows[0].n).toBe(1);
      expect(await balance("other")).toBe(before + 8);
      await activate(admin, "other").expect(200);
    } finally { cancelSpy.mockRestore(); lockSpy.mockRestore(); }
  });
  it("serializes an administrative credit adjustment with deactivation and refund", async () => {
    const admin = await login("admin"), before = await balance("other"), { reservation } = await reserve("event", 7, "other");
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const update = usersRepository.deactivateUser, lock = usersRepository.lockAdministrationUsers;
    const updateSpy = vi.spyOn(usersRepository, "deactivateUser").mockImplementationOnce(async (...args) => {
      const result = await update(...args); held.resolve(); await release.promise; return result;
    });
    let calls = 0;
    const lockSpy = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (++calls === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    const disabling = deactivate(admin, "other").then(result => result); let adjustment;
    try {
      await waitForSignal(held.promise);
      adjustment = admin.agent.post(`/api/v1/admin/users/${users.get("other")}/credits/increases`).set("Origin", origin)
        .set("X-CSRF-Token", admin.token).send({ amount: 3, reasonType: "correction", comment: "Prueba" }).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      expect((await disabling).status).toBe(200); expect((await adjustment).status).toBe(201);
      expect(await balance("other")).toBe(before + 3);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'", [reservation])).rows[0].n).toBe(1);
      await activate(admin, "other").expect(200);
    } finally { updateSpy.mockRestore(); lockSpy.mockRestore(); }
  });

  it("keeps a reservation whose start equals the decision instant", async () => {
    const admin = await login("admin"), { id, reservation } = await reserve("event", 0, "other");
    const start = (await db.owner.query("SELECT evt_starts_at FROM public.events WHERE evt_id=$1", [id])).rows[0].evt_starts_at.toISOString();
    const original = reservationRepository.findAccountDeactivationRoots;
    const spy = vi.spyOn(reservationRepository, "findAccountDeactivationRoots").mockImplementation(async (client, userId) => {
      const query = client.query.bind(client);
      client.query = (sql, params) => query(typeof sql === "string" ? sql.replace("clock_timestamp()", `'${start}'::timestamptz`) : sql, params);
      try { return await original(client, userId); } finally { client.query = query; }
    });
    try { await deactivate(admin, "other").expect(200); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [reservation])).rows[0].rsv_status).toBe("confirmed");
    await activate(admin, "other").expect(200);
  });
  it("serializes a concurrent role change with account deactivation", async () => {
    const admin = await login("admin"), held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const update = usersRepository.deactivateUser, lock = usersRepository.lockAdministrationUsers;
    const updateSpy = vi.spyOn(usersRepository, "deactivateUser").mockImplementationOnce(async (...args) => {
      const result = await update(...args); held.resolve(); await release.promise; return result;
    });
    let calls = 0;
    const lockSpy = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (++calls === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    const disabling = deactivate(admin, "other").then(result => result); let role;
    try {
      await waitForSignal(held.promise);
      role = admin.agent.patch(`/api/v1/admin/users/${users.get("other")}/administration`).set("Origin", origin)
        .set("X-CSRF-Token", admin.token).send({ administrativeRole: "establishment_manager", managedEstablishmentId: venue }).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      expect((await disabling).status).toBe(200); expect((await role).status).toBe(200);
      expect((await db.owner.query("SELECT usr_active,usr_administrative_role FROM public.users WHERE usr_id=$1", [users.get("other")])).rows[0])
        .toEqual({ usr_active: false, usr_administrative_role: "establishment_manager" });
      await activate(admin, "other").expect(200);
      await admin.agent.patch(`/api/v1/admin/users/${users.get("other")}/administration`).set("Origin", origin)
        .set("X-CSRF-Token", admin.token).send({ administrativeRole: null, managedEstablishmentId: null }).expect(200);
    } finally { updateSpy.mockRestore(); lockSpy.mockRestore(); }
  });

});
