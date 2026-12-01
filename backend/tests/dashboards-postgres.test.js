import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-283–286/289 dashboards", () => {
  let db, restore, pool, store, app, admin, manager, ordinary;
  const marker = `dashboard-${randomUUID()}`, origin = "http://localhost:5173", password = "fictional dashboard password";
  const users = {}, venues = [], accounts = [], events = [], rides = [], blocks = [], routes = [], reservations = [], requests = [], operations = [], sessions = new Set();
  const local = id => `/api/v1/establishments/${id ?? venues[0]}/dashboard`, global = "/api/v1/admin/dashboard";
  const email = label => `${marker}-${label}@example.test`;
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return agent;
  }
  async function event(id, venue, offset = "1 day", cancelled = false) {
    const row = (await db.owner.query(`INSERT INTO public.events(evt_id,evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      OVERRIDING SYSTEM VALUE VALUES ($1,$2,'Event','private-description',statement_timestamp()+$3::interval,statement_timestamp()+$3::interval+interval '1 hour','informational',$4,$5) RETURNING evt_id`,
    [id, venue, offset, id === "9007199254740993" ? "published" : "unpublished", cancelled])).rows[0];
    events.push(row.evt_id); return row.evt_id;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionPool: pool, sessionStore: store, sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    const hash = await hashPassword(password);
    for (let i = 0; i < 2; i++) {
      venues.push((await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active) VALUES ($1,'private-address',false) RETURNING est_id", [marker + i])).rows[0].est_id);
      accounts.push((await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id,cac_balance) VALUES ($1,$2) RETURNING cac_id", [venues[i], i === 0 ? 2147483647 : 0])).rows[0].cac_id);
    }
    for (const label of ["admin", "manager", "ordinary"]) users[label] = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_administrative_role,usr_est_managed_id)
      VALUES ($1,'Fixture','private-phone',$2,$3,$4,$5) RETURNING usr_id`, [label, email(label), hash, label === "admin" ? "general_administrator" : label === "manager" ? "establishment_manager" : null, label === "manager" ? venues[0] : null])).rows[0].usr_id;
    [admin, manager, ordinary] = await Promise.all([login("admin"), login("manager"), login("ordinary")]);
  }, 20000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        for (const [table, key, ids] of [["operation_records", "orc_id", operations], ["membership_requests", "mrq_id", requests],
          ["reservations", "rsv_id", reservations], ["organized_rides", "ord_id", rides], ["events", "evt_id", events],
          ["parking_blocks", "pbl_id", blocks], ["routes", "rte_id", routes], ["credit_accounts", "cac_id", accounts]])
          await db.owner.query(`DELETE FROM public.${table} WHERE ${key}=ANY($1::bigint[])`, [ids]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], Object.values(users)]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [Object.values(users)]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [venues]);
        await db.clearRequestLimits({ emails: Object.keys(users).map(email) }); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });
  it("returns exact empty summaries and counts active users without memberships", async () => {
    expect((await manager.get(local()).expect(200).expect("Cache-Control", "no-store")).body).toEqual({ establishmentId: venues[0], indicators: { upcomingEvents: 0, upcomingRides: 0, futureConfirmedReservations: 0, upcomingParkingBlocks: 0, promotionalBalance: 2147483647 }, upcomingActivities: [], upcomingParkingBlocks: [] });
    expect((await admin.get(global).expect(200)).body).toEqual({ indicators: { activeEstablishments: 0, activeUsers: 3, pendingMembershipRequests: 0, publishedRoutes: 0 }, pendingMembershipRequests: [], recentOperations: [] });
  });
  it("counts all future resources and current reservation ownership, limiting ordered lists to five", async () => {
    for (const id of ["2", "10", "20", "30", "40", "50", "9007199254740993"]) await event(id, venues[0]);
    // Equal instants exercise numeric ID ties rather than insertion time.
    await db.owner.query("UPDATE public.events SET evt_starts_at='2090-01-01T12:00Z',evt_expected_end_at='2090-01-01T13:00Z' WHERE evt_id=ANY($1::bigint[])", [events]);
    await event("70", venues[0], "-1 day"); await event("71", venues[0], "0 seconds"); await event("72", venues[0], "1 day", true); await event("73", venues[1]);
    const route = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ('route','easy','linear','published') RETURNING rte_id")).rows[0].rte_id; routes.push(route);
    let ride;
    for (const status of ["unpublished", "published"]) {
      const createdRide = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,'Ride','private','2090-01-01T12:00Z','2090-01-01T13:00Z',5,0,'2089-01-01T12:00Z','2090-01-01T10:00Z',$3,false) RETURNING ord_id`, [venues[0], route, status])).rows[0].ord_id; rides.push(createdRide); ride ??= createdRide;
    }
    for (let i = 0; i < 7; i++) blocks.push((await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2091-01-01T12:00Z'::timestamptz+$2*interval '2 hour','2091-01-01T13:00Z'::timestamptz+$2*interval '2 hour',5,0,false) RETURNING pbl_id`, [venues[0], i])).rows[0].pbl_id);
    for (const [column, resource, status] of [["rsv_evt_id", "2", "confirmed"], ["rsv_evt_id", "10", "confirmed"], ["rsv_ord_id", ride, "confirmed"], ["rsv_pbl_id", blocks[0], "confirmed"]]) {
      reservations.push((await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,${column},rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,now(),$4,0) RETURNING rsv_id`, [users.ordinary, resource, venues[1], status])).rows[0].rsv_id);
    }
    reservations.push((await db.owner.query(`INSERT INTO public.reservations(rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,2,$2,now(),'confirmed',0) RETURNING rsv_id`, [users.admin, venues[1]])).rows[0].rsv_id);
    for (const [id, cancelled] of [["20", true], ["70", false], ["71", false]]) reservations.push((await db.owner.query(`INSERT INTO public.reservations
      (rsv_usr_id,rsv_evt_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin)
      VALUES ($1,$2,$3,'2020-01-01T12:00Z',$4,0,$5,$6) RETURNING rsv_id`, [users.ordinary, id, venues[1], cancelled ? "cancelled" : "confirmed",
      cancelled ? "2020-01-02T12:00Z" : null, cancelled ? "resource_cancellation" : null])).rows[0].rsv_id);
    const value = (await manager.get(local()).expect(200)).body;
    expect(value.indicators).toEqual({ upcomingEvents: 7, upcomingRides: 2, futureConfirmedReservations: 5, upcomingParkingBlocks: 7, promotionalBalance: 2147483647 });
    expect(value.upcomingActivities.map(item => item.id)).toEqual(["2", "10", "20", "30", "40"]);
    expect(value.upcomingActivities[0]).toEqual({ type: "event", id: "2", title: "Event", startsAt: "2090-01-01T12:00:00.000000Z", publicationStatus: "unpublished", cancelled: false });
    expect(value.upcomingParkingBlocks).toHaveLength(5);
    expect(Object.keys(value.upcomingParkingBlocks[0]).sort()).toEqual(["availablePlaces", "cancelled", "capacity", "creditCost", "endsAt", "id", "startsAt"]);
    expect(value.upcomingParkingBlocks[0]).toMatchObject({ capacity: 5, availablePlaces: 4, creditCost: 0 });
    expect(value.upcomingParkingBlocks[1]).toMatchObject({ capacity: 5, availablePlaces: 5, creditCost: 0 });
    await db.owner.query("UPDATE public.events SET evt_est_id=$1 WHERE evt_id=2", [venues[1]]);
    expect((await manager.get(local()).expect(200)).body.indicators.futureConfirmedReservations).toBe(3);
    expect((await admin.get(local(venues[1])).expect(200)).body.indicators.futureConfirmedReservations).toBe(2);
    await db.owner.query("UPDATE public.events SET evt_est_id=$1 WHERE evt_id=2", [venues[0]]);
  });
  it("uses one data statement and observes either side of an atomic concurrent change", async () => {
    const query = pool.query.bind(pool), statements = [];
    const spy = vi.spyOn(pool, "query").mockImplementation((sql, ...args) => { if (typeof sql === "string" && sql.includes("WITH reference")) statements.push(sql); return query(sql, ...args); });
    try {
      await db.owner.query("BEGIN");
      await db.owner.query("UPDATE public.events SET evt_cancelled=true WHERE evt_id=2");
      await db.owner.query("UPDATE public.credit_accounts SET cac_balance=10 WHERE cac_id=$1", [accounts[0]]);
      const before = (await manager.get(local()).expect(200)).body;
      expect(before.indicators.upcomingEvents).toBe(7); expect(before.indicators.promotionalBalance).toBe(2147483647); expect(before.upcomingActivities[0].id).toBe("2");
      await db.owner.query("COMMIT");
      const after = (await manager.get(local()).expect(200)).body;
      expect(after.indicators.upcomingEvents).toBe(6); expect(after.indicators.promotionalBalance).toBe(10); expect(after.upcomingActivities.some(item => item.id === "2")).toBe(false);
      expect(statements).toHaveLength(2);
    } finally { await db.owner.query("ROLLBACK"); spy.mockRestore(); }
  });
  it("limits pending requests and recent audit summaries without losing BIGINT ordering or leaking fields", async () => {
    for (let i = 0; i < 7; i++) {
      const id = (await db.owner.query(`INSERT INTO public.users(usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ('Applicant','Fixture','private',$1,'not-a-real-hash') RETURNING usr_id`, [email('applicant'+i)])).rows[0].usr_id; users['applicant'+i] = id;
      requests.push((await db.owner.query(`INSERT INTO public.membership_requests(mrq_usr_id,mrq_plan,mrq_requested_at,mrq_conditions_version,mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur)
        VALUES ($1,'monthly','2030-01-01T12:00Z',1,1,10,10) RETURNING mrq_id`, [id])).rows[0].mrq_id);
      operations.push((await db.owner.query(`INSERT INTO public.operation_records(orc_id,orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id,orc_previous_values)
        OVERRIDING SYSTEM VALUE VALUES ($1,'2030-01-01T12:00Z','update','human',$2,$3,'{"description":"private-history"}') RETURNING orc_id`, [i === 6 ? "9007199254740993" : String(100+i), users.admin, venues[0]])).rows[0].orc_id);
    }
    await db.owner.query("UPDATE public.establishments SET est_active=true,est_latitude=0,est_longitude=0 WHERE est_id=$1", [venues[1]]);
    const result = (await admin.get(global).expect(200).expect("Cache-Control", "no-store")).body;
    expect(result.indicators).toEqual({ activeEstablishments: 1, activeUsers: 10, pendingMembershipRequests: 7, publishedRoutes: 1 });
    expect(result.pendingMembershipRequests.map(item => item.id)).toEqual(requests.slice(0, 5));
    expect(Object.keys(result.pendingMembershipRequests[0]).sort()).toEqual(["applicantId", "applicantLastName", "applicantName", "id", "plan", "requestedAt", "status"]);
    expect(result.recentOperations.map(item => item.id)).toEqual(["9007199254740993", "105", "104", "103", "102"]);
    expect(Object.keys(result.recentOperations[0])).toHaveLength(7);
    expect(JSON.stringify(result)).not.toMatch(/private-|password|previousValues|usr_|orc_/u);
    const before = await db.snapshot(); await admin.get(global).expect(200); await manager.get(local()).expect(200); expect(await db.snapshot()).toEqual(before);
  });
  it("keeps admin counts and pending lists in one snapshot across a confirmation", async () => {
    const query = pool.query.bind(pool), statements = [];
    const spy = vi.spyOn(pool, "query").mockImplementation((sql, ...args) => { if (typeof sql === "string" && sql.includes("WITH pending")) statements.push(sql); return query(sql, ...args); });
    try {
      await db.owner.query("BEGIN");
      await db.owner.query(`UPDATE public.membership_requests SET mrq_status='confirmed',mrq_confirmed_at='2030-01-02T12:00Z',
        mrq_usr_confirmed_by_id=$2,mrq_confirmed_amount_eur=10,mrq_accepted_version=1,mrq_accepted_at=mrq_requested_at,
        mrq_reference_date='2030-01-01',mrq_end_date='2030-02-01' WHERE mrq_id=$1`, [requests[0], users.admin]);
      const before = (await admin.get(global).expect(200)).body;
      expect(before.indicators.pendingMembershipRequests).toBe(7); expect(before.pendingMembershipRequests[0].id).toBe(requests[0]);
      await db.owner.query("COMMIT");
      const after = (await admin.get(global).expect(200)).body;
      expect(after.indicators.pendingMembershipRequests).toBe(6); expect(after.pendingMembershipRequests[0].id).toBe(requests[1]);
      expect(statements).toHaveLength(2);
    } finally { await db.owner.query("ROLLBACK"); spy.mockRestore(); }
  });
  it("enforces active sessions, roles, scope, input validation and missing resources", async () => {
    for (const path of [local(), global]) {
      expect((await request(app).get(path)).status).toBe(401); expect((await ordinary.get(path)).status).toBe(403);
      expect((await request(app).get(path).set("Cookie", "caferacer.sid=s%3Ainvalid.signature")).status).toBe(401);
      expect((await admin.get(path+'?page=1&page=2')).status).toBe(400);
    }
    expect((await manager.get(global)).status).toBe(403); expect((await manager.get(local(venues[1]))).status).toBe(403);
    expect((await admin.get(local("9223372036854775807"))).status).toBe(404); expect((await admin.get(local("01"))).status).toBe(400);
    try { await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.admin]); expect((await admin.get(global)).status).toBe(401); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.admin]); }
  });
});
