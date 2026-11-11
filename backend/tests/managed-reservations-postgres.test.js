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

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("managed reservations HTTP with PostgreSQL", () => {
  let db, restore, pool, store, app, venue, route;
  const memberships = [], membershipRequests = [], extraEvents = [], blocks = [];
  const users = new Map(), sessions = new Set(), rides = [], accounts = [];
  const marker = `managed-reservation-${randomUUID()}`, origin = "http://localhost:5173", password = "contraseña ficticia reservas 🔑";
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
  it("returns three types in global order with minimal participants, filters and administrative deadlines", async () => {
    const id = await ride(0), manager = await login("manager");
    const event = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,$2,'Fixture','2099-01-03T12:00Z','2099-01-03T14:00Z','informational','withdrawn',false) RETURNING evt_id`, [venue, marker])).rows[0].evt_id; extraEvents.push(event);
    const block = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2099-01-04T12:00Z','2099-01-04T14:00Z',2,0,false) RETURNING pbl_id`, [venue])).rows[0].pbl_id; blocks.push(block);
    const ids = [];
    for (const [column, resource, status] of [["rsv_ord_id", id, "confirmed"], ["rsv_evt_id", event, "cancelled"], ["rsv_pbl_id", block, "confirmed"]]) {
      ids.push((await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,${column},rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin)
        VALUES ($1,$2,$3,clock_timestamp(),$4,0,CASE WHEN $4='cancelled' THEN clock_timestamp() END,CASE WHEN $4='cancelled' THEN 'resource_cancellation' END) RETURNING rsv_id`, [users.get("user"), resource, venue, status])).rows[0].rsv_id);
    }
    const endpoint = `/api/v1/establishments/${venue}/reservations`;
    const first = (await manager.agent.get(`${endpoint}?page=1&pageSize=2`).expect(200).expect("Cache-Control", "no-store")).body;
    const second = (await manager.agent.get(`${endpoint}?page=2&pageSize=2`).expect(200)).body;
    expect([...first.items,...second.items].map(row => row.resourceType)).toEqual(["parking","event","ride"]);
    expect(first.pagination.hasNextPage).toBe(true); expect(second.pagination.hasNextPage).toBe(false);
    expect(first.items[0].participant).toEqual({ id: users.get("user"), name: "user", lastName: "Test" });
    expect(first.items[0].canCancelAdministratively).toBe(true); expect(first.items[1].canCancelAdministratively).toBe(false);
    expect(Object.keys(first.items[0])).toHaveLength(15);
    const detail = (await manager.agent.get(`${endpoint}/${ids[0]}`).expect(200)).body;
    expect(detail.participant).toEqual({ id: users.get("user"), name: "user", lastName: "Test", email: null, phone: null });
    expect(detail).toMatchObject({ establishmentId: venue, canCancel: true, canCancelAdministratively: true });
    expect(JSON.stringify(detail)).not.toContain(email("user"));
    let instant = "2099-01-02T12:00:00.000000Z"; const query = pool.query.bind(pool);
    const spy = vi.spyOn(pool, "query").mockImplementation((sql, ...args) => query(typeof sql === "string" && sql.includes("FROM public.reservations reservation")
      ? sql.replaceAll("statement_timestamp()", `'${instant}'::timestamptz`) : sql, ...args));
    try {
      expect((await manager.agent.get(`${endpoint}/${ids[0]}`).expect(200)).body).toMatchObject({ canCancel: true, canCancelAdministratively: true });
      instant = "2099-01-02T12:00:00.000001Z";
      expect((await manager.agent.get(`${endpoint}/${ids[0]}`).expect(200)).body).toMatchObject({ canCancel: false, canCancelAdministratively: true });
      instant = "2099-01-03T14:00:00.000000Z";
      expect((await manager.agent.get(`${endpoint}/${ids[0]}`).expect(200)).body.canCancelAdministratively).toBe(false);
    } finally { spy.mockRestore(); }
    expect((await manager.agent.get(`${endpoint}?resourceType=ride&resourceId=${id}`).expect(200)).body.items.map(row => row.id)).toEqual([ids[0]]);
    expect((await manager.agent.get(`${endpoint}?resourceType=event&resourceId=${event}`).expect(200)).body.items.map(row => row.id)).toEqual([ids[1]]);
    expect((await manager.agent.get(`${endpoint}?resourceType=parking&resourceId=${block}`).expect(200)).body.items.map(row => row.id)).toEqual([ids[2]]);
    const empty = await ride(0);
    expect((await manager.agent.get(`${endpoint}?resourceType=ride&resourceId=${empty}`).expect(200)).body.items).toEqual([]);
    for (const query of ["resourceType=ride", "resourceId=1", "resourceType=ride&resourceId=0", "resourceType=ride&resourceId=1&resourceId=1", "page=1&page=2", "extra=1"])
      await manager.agent.get(`${endpoint}?${query}`).expect(400);
    await manager.agent.get(`${endpoint}?resourceType=event&resourceId=9223372036854775807`).expect(404);
    await db.owner.query("UPDATE public.organized_rides SET ord_expected_end_at=clock_timestamp()-interval '1 hour',ord_starts_at=clock_timestamp()-interval '2 hours',ord_registration_ends_at=clock_timestamp()-interval '3 hours' WHERE ord_id=$1", [id]);
    expect((await manager.agent.get(`${endpoint}/${ids[0]}`).expect(200)).body).toMatchObject({ canCancel: false, canCancelAdministratively: false });
  });
  it("checks role, current resource ownership and unchanged historical establishment", async () => {
    const id = await ride(0), manager = await login("manager"), admin = await login("admin"), ordinary = await login("user");
    const otherVenue = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id", [marker])).rows[0].est_id;
    const reservation = (await db.owner.query("INSERT INTO public.reservations(rsv_usr_id,rsv_ord_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent) VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0) RETURNING rsv_id", [users.get("user"),id,venue])).rows[0].rsv_id;
    const old = `/api/v1/establishments/${venue}/reservations`, target = `/api/v1/establishments/${otherVenue}/reservations`;
    try {
      await request(app).get(old).expect(401); await ordinary.agent.get(old).expect(403); await manager.agent.get(target).expect(403);
      await db.owner.query("UPDATE public.organized_rides SET ord_est_id=$1 WHERE ord_id=$2", [otherVenue,id]);
      await manager.agent.get(`${old}/${reservation}`).expect(404);
      await manager.agent.get(`${old}?resourceType=ride&resourceId=${id}`).expect(404);
      const detail = (await admin.agent.get(`${target}/${reservation}`).expect(200)).body;
      expect(detail.establishmentId).toBe(venue); expect(detail.participant.id).toBe(users.get("user"));
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
      await manager.agent.get(old).expect(403);
    } finally { await db.owner.query("UPDATE public.organized_rides SET ord_est_id=$1 WHERE ord_id=$2", [venue,id]); await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [otherVenue]); }
  });
});
