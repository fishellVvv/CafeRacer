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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("ride reservation HTTP with PostgreSQL", () => {
  let db, restore, pool, store, app, venue, route;
  const memberships = [], membershipRequests = [], extraEvents = [], blocks = [];
  const users = new Map(), sessions = new Set(), rides = [], accounts = [];
  const marker = `ride-reservation-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia reservas 🔑";
  const email = label => `${marker}-${label}@example.test`;
  async function login(label) { const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken }; }
  const post = (session, url, body) => { const call = session.agent.post(url).set("Origin", origin).set("X-CSRF-Token", session.token); return body === undefined ? call : call.send(body); };
  const url = id => `/api/v1/organized-rides/${id}/reservations`;
  async function ride(cost = 12, capacity = 3) {
    const id = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'Plaza','2099-01-03T12:00Z','2099-01-03T14:00Z',$4,$5,'2020-01-01T00:00Z','2099-01-03T10:00Z','published',false) RETURNING ord_id`, [venue, route, marker, capacity, cost])).rows[0].ord_id; rides.push(id); return id;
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
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_ord_id=ANY($1::bigint[])", [rides]);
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
  it("confirms a free ride only for active members and returns a usable Location", async () => {
    const id = await ride(0), user = await login("user"), admin = await login("admin"), member = await login("member");
    await post(user, url(id)).expect(403); await post(admin, url(id)).expect(403);
    const result = await post(member, url(id)).expect(201).expect("Cache-Control", "no-store");
    expect(result.body).toMatchObject({ resourceType: "ride", resourceId: id, resourceTitle: marker, establishmentId: venue, creditsSpent: 0, status: "confirmed", canCancel: true });
    expect(Object.keys(result.body)).toHaveLength(13); expect((await member.agent.get(result.headers.location).expect(200)).body).toEqual(result.body);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1", [result.body.id])).rows[0].n).toBe(0);
    await post(member, url(id)).expect(409);
    await admin.agent.patch(`/api/v1/establishments/${venue}/organized-rides/${id}`).set("Origin", origin).set("X-CSRF-Token", admin.token).send({ creditCost: 1 }).expect(409);
  });
  it("enforces the session, CSRF and empty request body", async () => {
    const id = await ride(0), member = await login("member");
    const anonymous = request.agent(app), anonymousToken = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await anonymous.post(url(id)).set("Origin", origin).set("X-CSRF-Token", anonymousToken).expect(401);
    await member.agent.post(url(id)).set("Origin", origin).expect(403);
    await post(member, url(id), { userId: users.get("other") }).expect(422);
    await post(member, url("invalid")).expect(400);
  });
  it("consumes the exact cost and protects the associated withdrawn route", async () => {
    const id = await ride(12), member = await login("member"), admin = await login("admin");
    const before = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("member")])).rows[0].cac_balance;
    const result = await post(member, url(id)).expect(201); expect(result.body.creditsSpent).toBe(12);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("member")])).rows[0].cac_balance).toBe(before - 12);
    expect((await db.owner.query("SELECT cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1", [result.body.id])).rows[0].cmv_amount).toBe(12);
    await admin.agent.patch(`/api/v1/admin/routes/${route}`).set("Origin", origin).set("X-CSRF-Token", admin.token).send({ difficulty: "medium" }).expect(409);
  });
  it("rejects non-public, cancelled, closed, full and incomplete-route rides", async () => {
    const member = await login("member"), other = await login("other"), hidden = await ride(), cancelled = await ride(), closed = await ride(), full = await ride(0, 1), incomplete = await ride();
    await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='withdrawn' WHERE ord_id=$1", [hidden]); await post(member, url(hidden)).expect(404);
    await db.owner.query("UPDATE public.organized_rides SET ord_cancelled=true WHERE ord_id=$1", [cancelled]); await post(member, url(cancelled)).expect(409);
    await db.owner.query("UPDATE public.organized_rides SET ord_registration_ends_at=clock_timestamp()-interval '1 second' WHERE ord_id=$1", [closed]); await post(member, url(closed)).expect(409);
    await db.owner.query("UPDATE public.organized_rides SET ord_registration_starts_at=clock_timestamp()+interval '1 day',ord_registration_ends_at='2099-01-03T10:00Z' WHERE ord_id=$1", [closed]); await post(member, url(closed)).expect(409);
    await post(member, url(full)).expect(201); await post(other, url(full)).expect(409);
    await db.owner.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1 AND rpt_point_role='arrival'", [route]);
    try { await post(other, url(incomplete)).expect(409); } finally { await db.owner.query("INSERT INTO public.route_points(rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_latitude,rpt_longitude) VALUES ($1,30,'arrival',41,-4)", [route]); }
  });
  it("rolls back insufficient funds and a failed consumption", async () => {
    const member = await login("other"), id = await ride(200); const before = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance;
    await post(member, url(id)).expect(409); await db.owner.query("UPDATE public.organized_rides SET ord_credit_cost=5 WHERE ord_id=$1", [id]);
    const spy = vi.spyOn(credits, "insertReservationConsumption").mockRejectedValueOnce(new Error("failure"));
    try { await post(member, url(id)).expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_ord_id=$1", [id])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(before);
  });
  it("serializes the last place and coordinates confirmation with full cancellation", async () => {
    const first = await login("member"), second = await login("other"), admin = await login("admin"), last = await ride(0, 1);
    const responses = await Promise.all([post(first, url(last)), post(second, url(last))]); expect(responses.map(item => item.status).sort()).toEqual([201, 409]);
    const id = await ride(5), before = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance;
    const [confirmation, cancellation] = await Promise.all([post(second, url(id)), post(admin, `/api/v1/establishments/${venue}/organized-rides/${id}/cancel`)]);
    expect([201, 409]).toContain(confirmation.status); expect(cancellation.status).toBe(200);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_ord_id=$1 AND rsv_status='confirmed'", [id])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(before);
  });
  it("returns all three resource types in one private globally paginated history", async () => {
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id IN (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1)", [users.get("member")]);
    await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=$1", [users.get("member")]);
    const member = await login("member"), id = await ride(0), confirmation = await post(member, url(id)).expect(201);
    const event = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,$2,'Fixture','2099-01-03T12:00Z','2099-01-03T14:00Z','informational','withdrawn',false) RETURNING evt_id`, [venue, marker])).rows[0].evt_id; extraEvents.push(event);
    const block = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2099-01-04T12:00Z','2099-01-04T14:00Z',2,0,false) RETURNING pbl_id`, [venue])).rows[0].pbl_id; blocks.push(block);
    for (const [column, resource] of [["rsv_evt_id", event], ["rsv_pbl_id", block]]) await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,${column},rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent) VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0)`, [users.get("member"), resource, venue]);
    const first = (await member.agent.get("/api/v1/me/reservations?page=1&pageSize=2").expect(200)).body;
    const second = (await member.agent.get("/api/v1/me/reservations?page=2&pageSize=2").expect(200)).body;
    const items = [...first.items, ...second.items]; expect(items.map(item => item.resourceType)).toEqual(["parking", "event", "ride"]);
    expect(first.pagination.hasNextPage).toBe(true); expect(second.pagination.hasNextPage).toBe(false);
    await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='withdrawn',ord_cancelled=true WHERE ord_id=$1", [id]);
    await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=$1", [memberships[0]]);
    try { expect((await member.agent.get(confirmation.headers.location).expect(200)).body).toMatchObject({ resourceType: "ride", resourceId: id, establishmentId: venue }); }
    finally { await db.owner.query("INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date) VALUES ($1,$2,'monthly',(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date-1,(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')+interval '1 month')::date)", [memberships[0], membershipRequests[0]]); }
    const foreign = await login("user"); await foreign.agent.get(confirmation.headers.location).expect(404);
  });
  it("applies the inclusive 24-hour cancellation deadline", async () => {
    const member = await login("member"), id = await ride(0), confirmation = await post(member, url(id)).expect(201);
    let instant = "2099-01-02T12:00:00.000000Z"; const query = pool.query.bind(pool);
    const spy = vi.spyOn(pool, "query").mockImplementation((sql, ...args) => query(typeof sql === "string" && sql.includes("FROM public.reservations reservation")
      ? sql.replaceAll("statement_timestamp()", `'${instant}'::timestamptz`) : sql, ...args));
    try {
      expect((await member.agent.get(confirmation.headers.location).expect(200)).body.canCancel).toBe(true);
      instant = "2099-01-02T12:00:00.000001Z";
      expect((await member.agent.get(confirmation.headers.location).expect(200)).body.canCancel).toBe(false);
    } finally { spy.mockRestore(); }
  });
  it("revalidates a confirmed ride and its refund after an observed full-cancellation lock wait", async () => {
    const member = await login("other"), admin = await login("admin"), id = await ride(5);
    const before = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance;
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservations.insertRideReservation, lock = establishments.lockEstablishment;
    const insertSpy = vi.spyOn(reservations, "insertRideReservation").mockImplementationOnce(async (...args) => {
      const row = await insert(...args); held.resolve(); await release.promise; return row;
    });
    const lockSpy = vi.spyOn(establishments, "lockEstablishment").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    const confirmation = post(member, url(id)).then(result => result); let cancellation;
    try {
      await waitForSignal(held.promise);
      cancellation = post(admin, `/api/v1/establishments/${venue}/organized-rides/${id}/cancel`).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      const result = await confirmation; expect(result.status).toBe(201); expect((await cancellation).status).toBe(200);
      expect((await db.owner.query("SELECT rsv_status,rsv_cancellation_origin FROM public.reservations WHERE rsv_id=$1", [result.body.id])).rows[0])
        .toEqual({ rsv_status: "cancelled", rsv_cancellation_origin: "resource_cancellation" });
      expect((await db.owner.query("SELECT cmv_operation_type,cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [result.body.id])).rows)
        .toEqual([{ cmv_operation_type: "reservation_consumption", cmv_amount: 5 }, { cmv_operation_type: "reservation_refund", cmv_amount: 5 }]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("other")])).rows[0].cac_balance).toBe(before);
      expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_ord_id=$1 AND orc_operation_type='cancel'", [id])).rows[0].n).toBe(1);
    } finally { insertSpy.mockRestore(); lockSpy.mockRestore(); }
  });

});
