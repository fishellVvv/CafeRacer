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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("administrative cancellation HTTP with PostgreSQL", () => {
  let db, restore, pool, store, app, venue, route;
  const memberships = [], membershipRequests = [], extraEvents = [], blocks = [];
  const users = new Map(), sessions = new Set(), rides = [], accounts = [];
  const marker = `admin-cancel-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia reservas 🔑";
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
      await db.owner.query("DELETE FROM public.operation_records WHERE orc_rsv_id IN (SELECT rsv_id FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[]))", [[...users.values()]]);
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
  const url = id => `/api/v1/establishments/${venue}/reservations/${id}/cancel`;
  const send = (session, id, body) => { const req = session.agent.post(url(id)).set("Origin", origin).set("X-CSRF-Token", session.token); return body === undefined ? req : req.send(body); };
  it.each(["event", "ride", "parking"])("cancels %s with one audit and its historical refund", async type => {
    const manager = await login("manager"), { id, reservation } = await reserve(type, 13);
    const resource = { event: ["events", "evt_id", "evt_credit_cost"], ride: ["organized_rides", "ord_id", "ord_credit_cost"], parking: ["parking_blocks", "pbl_id", "pbl_credit_cost"] }[type];
    await db.owner.query(`UPDATE public.${resource[0]} SET ${resource[2]}=90 WHERE ${resource[1]}=$1`, [id]);
    const result = await send(manager, reservation, { reason: "  Gestión  " }).expect(200).expect("Cache-Control", "no-store");
    expect(result.body).toMatchObject({ id: reservation, resourceType: type, status: "cancelled", creditsSpent: 13, cancellationOrigin: "administrative", canCancel: false, canCancelAdministratively: false, participant: { id: users.get("user"), email: null, phone: null } });
    expect(Object.keys(result.body)).toHaveLength(15); expect(JSON.stringify(result.body)).not.toMatch(/Gestión|password|private/i);
    expect((await db.owner.query("SELECT rsv_usr_cancelled_by_id,rsv_cancellation_reason FROM public.reservations WHERE rsv_id=$1", [reservation])).rows[0]).toEqual({ rsv_usr_cancelled_by_id: users.get("manager"), rsv_cancellation_reason: "Gestión" });
    const moves = (await db.owner.query("SELECT cmv_operation_type,cmv_amount,cmv_cmv_original_consumption_id,cmv_id FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [reservation])).rows;
    expect(moves).toHaveLength(2); expect(moves[1]).toMatchObject({ cmv_operation_type: "reservation_refund", cmv_amount: 13, cmv_cmv_original_consumption_id: moves[0].cmv_id });
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_rsv_id=$1 AND orc_operation_type='cancel'", [reservation])).rows[0].n).toBe(1);
    await send(manager, reservation).expect(409);
  });
  it("enforces session, scope, CSRF and strict optional reason without disclosing other reservations", async () => {
    const manager = await login("manager"), user = await login("user"), admin = await login("admin"), { reservation } = await reserve("event");
    await send(user, reservation).expect(403); await manager.agent.post(url(reservation)).set("Origin", origin).expect(403);
    for (const body of [{ reason: null }, { reason: "  " }, { unknown: 1 }, { reason: "\0" }]) await send(manager, reservation, body).expect(422);
    await manager.agent.post(url(reservation)).set("Origin", origin).set("X-CSRF-Token", manager.token).set("Content-Type", "application/json").send("null").expect(422);
    const anon = request.agent(app), token = (await anon.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await anon.post(url(reservation)).set("Origin", origin).set("X-CSRF-Token", token).expect(401);
    await send(admin, "9223372036854775807").expect(404);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]); await send(manager, reservation).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]);
    await send(admin, reservation, {}).expect(200);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1", [reservation])).rows[0].n).toBe(0);
  });
  it("uses the current establishment, preserving the historical one", async () => {
    const manager = await login("manager"), admin = await login("admin"), { id, reservation } = await reserve("ride");
    const other = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id", [marker])).rows[0].est_id;
    try {
      await db.owner.query("UPDATE public.organized_rides SET ord_est_id=$1 WHERE ord_id=$2", [other,id]);
      await send(manager, reservation).expect(404);
      await manager.agent.post(`/api/v1/establishments/${other}/reservations/${reservation}/cancel`).set("Origin", origin).set("X-CSRF-Token", manager.token).expect(403);
      const result = await admin.agent.post(`/api/v1/establishments/${other}/reservations/${reservation}/cancel`).set("Origin", origin).set("X-CSRF-Token", admin.token).expect(200);
      expect(result.body.establishmentId).toBe(venue);
    } finally { await db.owner.query("UPDATE public.organized_rides SET ord_est_id=$1 WHERE ord_id=$2", [venue,id]); await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [other]); }
  });
  it("allows cancellation during service but rejects its exact end", async () => {
    const admin = await login("admin"), active = await reserve("event"), expired = await reserve("ride");
    await db.owner.query("UPDATE public.events SET evt_starts_at=clock_timestamp()-interval '1 hour',evt_expected_end_at=clock_timestamp()+interval '1 hour',evt_registration_ends_at=clock_timestamp()-interval '2 hours' WHERE evt_id=$1", [active.id]);
    expect((await send(admin, active.reservation).expect(200)).body.canCancelAdministratively).toBe(false);
    await db.owner.query("UPDATE public.organized_rides SET ord_starts_at='2030-03-31T01:30Z',ord_expected_end_at='2030-03-31T03:30Z',ord_registration_ends_at='2030-03-30T00:00Z' WHERE ord_id=$1", [expired.id]);
    let instant = "2030-03-31T03:30:00.000000Z"; const cancel = reservationRepository.cancelManagedReservation;
    const spy = vi.spyOn(reservationRepository, "cancelManagedReservation").mockImplementation(async (client, ...args) => {
      const query = client.query; client.query = function(sql, ...values) { return query.call(this, typeof sql === "string" && sql.includes("UPDATE public.reservations r SET rsv_status='cancelled'") ? sql.replaceAll("clock_timestamp()", `'${instant}'::timestamptz`) : sql, ...values); };
      try { return await cancel(client, ...args); } finally { client.query = query; }
    });
    try { await send(admin, expired.reservation).expect(409); instant = "2030-03-31T03:30:00.000001Z"; await send(admin, expired.reservation).expect(409); } finally { spy.mockRestore(); }
  });
  it.each(["audit", "refund"])("rolls back all effects when %s fails", async failing => {
    const admin = await login("admin"), { reservation } = await reserve("event", 7);
    const before = (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("user")])).rows[0].cac_balance;
    const spy = failing === "audit" ? vi.spyOn(auditRepository, "insertReservationCancellation").mockRejectedValueOnce(new Error("failure")) : vi.spyOn(credits, "insertReservationRefund").mockRejectedValueOnce(new Error("failure"));
    try { await send(admin, reservation).expect(500); } finally { spy.mockRestore(); }
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [reservation])).rows[0].rsv_status).toBe("confirmed");
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("user")])).rows[0].cac_balance).toBe(before);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_rsv_id=$1", [reservation])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1", [reservation])).rows[0].n).toBe(1);
  });
  it("coordinates concurrent administrative, voluntary and full cancellation", async () => {
    const admin = await login("admin"), user = await login("user"), one = await reserve("event", 4);
    const own = user.agent.post(`/api/v1/me/reservations/${one.reservation}/cancel`).set("Origin", origin).set("X-CSRF-Token", user.token);
    const results = await Promise.all([send(admin, one.reservation), own]); expect(results.map(row => row.status).sort()).toEqual([200,409]);
    const two = await reserve("ride", 5), full = admin.agent.post(`/api/v1/establishments/${venue}/organized-rides/${two.id}/cancel`).set("Origin", origin).set("X-CSRF-Token", admin.token);
    const [single, complete] = await Promise.all([send(admin, two.reservation), full]); expect([200,409]).toContain(single.status); expect(complete.status).toBe(200);
    for (const id of [one.reservation,two.reservation]) expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'", [id])).rows[0].n).toBe(1);
  });
});
