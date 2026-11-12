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
import * as parkingRepository from "../src/modules/parking/parking.repository.js";
import * as reservationsRepository from "../src/modules/reservations/reservations.repository.js";


describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-221 parking cancellation", () => {
  let db, restore, pool, store, app, fixtures, membership, membershipRequest;
  const users = new Map(), sessions = new Set(), blocks = [], accounts = [];
  const marker = `parking-cancel-${randomUUID()}`, origin = "http://localhost:5173", password = "test password 123";
  const email = role => `${marker}-${role}@example.test`;
  const path = () => `/api/v1/establishments/${fixtures.venues.full.est_id}/parking-blocks`;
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
  async function create() {
    const day = blocks.length + 1;
    const start = `2099-06-${String(day).padStart(2, "0")}T10:00:00Z`;
    const end = `2099-06-${String(day).padStart(2, "0")}T11:00:00Z`;
    const id = (await db.owner.query(`INSERT INTO public.parking_blocks
      (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,$2,$3,5,10,false) RETURNING pbl_id`, [fixtures.venues.full.est_id,start,end])).rows[0].pbl_id;
    blocks.push(id); return id;
  }
  async function reserve(id, user, cost) {
    await db.application.query("BEGIN");
    try {
      const row = (await db.application.query(`INSERT INTO public.reservations
        (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',$4) RETURNING rsv_id`,
      [users.get(user),id,fixtures.venues.full.est_id,cost])).rows[0];
      await consumeReservationCredits(db.application,row.rsv_id); await db.application.query("COMMIT"); return row.rsv_id;
    } catch (error) { await db.application.query("ROLLBACK"); throw error; }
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
    membership = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get("user")])).rows[0].mbr_id;
    membershipRequest = (await db.owner.query(`INSERT INTO public.membership_requests(mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
      mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
      VALUES ($1,'monthly','confirmed','2020-01-01T12:00Z','2020-01-01T12:00Z',$2,1,1,'2020-01-01T12:00Z','2020-01-01','2020-02-01',1,10,10,10) RETURNING mrq_id`, [users.get("user"),users.get("admin")])).rows[0].mrq_id;
    await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
      VALUES ($1,$2,'monthly',(clock_timestamp() AT TIME ZONE 'Europe/Madrid')::date-1,(date_trunc('month',clock_timestamp() AT TIME ZONE 'Europe/Madrid')+interval '1 month')::date)`, [membership,membershipRequest]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2",
      [fixtures.venues.full.est_id, users.get("manager")]);
  }, 20000);
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.reservations WHERE rsv_pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users.values()]]);
        await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=$1", [membership]);
        await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=$1", [membershipRequest]);
        await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=$1", [membership]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });
  it("cancels an empty block, forbids editing and permits a replacement", async () => {
    const manager = await login("manager"), id = await create(), url = `${path()}/${id}`;
    const result = await send(manager, `${url}/cancel`).expect(200).expect("Cache-Control", "no-store");
    expect(result.body).toMatchObject({ id, cancelled: true, acceptingReservations: false });
    await send(manager, `${url}/cancel`).expect(409);
    await manager.agent.patch(url).set("Origin", origin).set("X-CSRF-Token", manager.token).send({ capacity: 3 }).expect(409);
    expect((await manager.agent.get(url).expect(200)).body.cancelled).toBe(true);
    const publicList = await manager.agent.get(`/api/v1/establishments/${fixtures.venues.full.est_id}/parking-availability?date=2099-06-01`).expect(200);
    expect(publicList.body.items.find(item => item.id === id)).toBeUndefined();
    const replacement = await send(manager, path(), { startsAt: result.body.startsAt, endsAt: result.body.endsAt, capacity: 2, creditCost: 0 }).expect(201);
    blocks.push(replacement.body.id);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.operation_records WHERE orc_pbl_id=$1 AND orc_operation_type='cancel'", [id])).rows[0].n).toBe(1);
  });
  it("refunds historical consumption for multiple holders and preserves free and previously cancelled reservations", async () => {
    const admin = await login("admin"), id = await create();
    const first = await reserve(id,"user",13), second = await reserve(id,"free",7), free = await reserve(id,"admin",0), old = await reserve(id,"previous",0);
    await db.owner.query("UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),rsv_cancellation_origin='resource_cancellation' WHERE rsv_id=$1", [old]);
    const previous = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_id=$1", [old])).rows[0];
    await send(admin, `${path()}/${id}/cancel`).expect(200);
    const rows = (await db.owner.query("SELECT * FROM public.reservations WHERE rsv_pbl_id=$1", [id])).rows;
    expect(rows.find(row => row.rsv_id === old)).toEqual(previous);
    expect(rows.filter(row => row.rsv_id !== old).every(row => row.rsv_status === "cancelled" && row.rsv_cancellation_origin === "resource_cancellation" && row.rsv_usr_cancelled_by_id === null)).toBe(true);
    const moves = (await db.owner.query("SELECT * FROM public.credit_movements WHERE cmv_rsv_id=ANY($1::bigint[]) ORDER BY cmv_id", [[first,second,free,old]])).rows;
    expect(moves.filter(row => row.cmv_operation_type === "reservation_refund").map(row => row.cmv_amount).sort((a,b) => a-b)).toEqual([7,13]);
    expect(moves.filter(row => row.cmv_rsv_id === free || row.cmv_rsv_id === old)).toHaveLength(0);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) ORDER BY cac_balance", [[users.get("user"),users.get("free")]])).rows.map(row => row.cac_balance)).toEqual([100,100]);
    const owner = await login("user");
    expect((await owner.agent.get(`/api/v1/me/reservations/${first}`).expect(200)).body).toMatchObject({ status: "cancelled", canCancel: false, creditsSpent: 13 });
  });
  it("enforces authorization, session, CSRF, empty body and deadline", async () => {
    const manager = await login("manager"), admin = await login("admin"), user = await login("user"), id = await create(), url = `${path()}/${id}/cancel`;
    await send(user,url).expect(403);
    await manager.agent.post(url).set("Origin",origin).expect(403);
    await send(manager,url,{extra:true}).expect(422);
    await manager.agent.post(url).set("Origin","http://example.test").set("X-CSRF-Token",manager.token).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1",[users.get("manager")]);
    await send(manager,url).expect(403);
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1",[users.get("manager")]);
    await send(admin,`/api/v1/establishments/${fixtures.venues.inactive.est_id}/parking-blocks/${id}/cancel`).expect(404);
    const anonymous = request.agent(app), token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await anonymous.post(url).set("Origin",origin).set("X-CSRF-Token",token).expect(401);
    await db.owner.query("UPDATE public.parking_blocks SET pbl_starts_at=clock_timestamp()-interval '2 hours',pbl_ends_at=clock_timestamp()-interval '1 hour' WHERE pbl_id=$1",[id]);
    await send(admin,url).expect(409);
    const ongoing = await create();
    await db.owner.query("UPDATE public.parking_blocks SET pbl_starts_at=clock_timestamp()-interval '1 hour',pbl_ends_at=clock_timestamp()+interval '1 hour' WHERE pbl_id=$1",[ongoing]);
    await send(manager,`${path()}/${ongoing}/cancel`,{}).expect(200);
  });
  for (const failure of ["refund", "audit"]) it(`rolls back when ${failure} fails`, async () => {
    const admin = await login("admin"), id = await create(), reservationId = await reserve(id,"user",7);
    const spy = failure === "refund" ? vi.spyOn(creditsRepository,"insertReservationRefund").mockRejectedValueOnce(new Error("refund")) : vi.spyOn(auditRepository,"insertParkingOperation").mockRejectedValueOnce(new Error("audit"));
    try { await send(admin,`${path()}/${id}/cancel`).expect(500); } finally { spy.mockRestore(); }
    expect((await admin.agent.get(`${path()}/${id}`).expect(200)).body.cancelled).toBe(false);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1",[reservationId])).rows[0].rsv_status).toBe("confirmed");
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1",[reservationId])).rows[0].n).toBe(1);
    await send(admin,`${path()}/${id}/cancel`).expect(200);
  });
  it("serializes full and individual cancellations without duplicate refunds", async () => {
    const admin = await login("admin"), user = await login("user"), id = await create(), reservationId = await reserve(id,"user",11);
    const results = await Promise.all([send(admin,`${path()}/${id}/cancel`), send(user,`/api/v1/me/reservations/${reservationId}/cancel`)]);
    expect(results[0].status).toBe(200); expect([200,409]).toContain(results[1].status);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'",[reservationId])).rows[0].n).toBe(1);
    const other = await create(), r = await reserve(other,"user",11), manager = await login("manager");
    const both = await Promise.all([send(admin,`${path()}/${other}/cancel`),send(manager,`${path()}/${other}/cancel`)]);
    expect(both.map(item => item.status).sort()).toEqual([200,409]);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.credit_movements WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_refund'",[r])).rows[0].n).toBe(1);
  });
  it("coordinates a new confirmation with full cancellation", async () => {
    const admin = await login("admin"), user = await login("user"), id = await create();
    const results = await Promise.all([send(admin,`${path()}/${id}/cancel`),send(user,`/api/v1/parking-blocks/${id}/reservations`)]);
    expect(results[0].status).toBe(200); expect([201,409]).toContain(results[1].status);
    expect((await db.owner.query("SELECT count(*)::int n FROM public.reservations WHERE rsv_pbl_id=$1 AND rsv_status='confirmed'",[id])).rows[0].n).toBe(0);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1",[users.get("user")])).rows[0].cac_balance).toBe(100);
  });
  it("rejects the exact end instant using PostgreSQL comparison", async () => {
    const admin = await login("admin"), id = await create();
    const end = (await db.owner.query("SELECT pbl_ends_at FROM public.parking_blocks WHERE pbl_id=$1",[id])).rows[0].pbl_ends_at.toISOString();
    const original = parkingRepository.cancelParkingIfOpen;
    const spy = vi.spyOn(parkingRepository,"cancelParkingIfOpen").mockImplementation(async (client,...args) => {
      const query = client.query.bind(client);
      client.query = (sql,params) => query(typeof sql === "string" ? sql.replace("clock_timestamp()", `'${end}'::timestamptz`) : sql,params);
      try { return await original(client,...args); } finally { client.query = query; }
    });
    try { await send(admin,`${path()}/${id}/cancel`).expect(409); } finally { spy.mockRestore(); }
  });
  it("revalidates holders after waiting for the block", async () => {
    const admin = await login("admin"), id = await create();
    let signal; const reached = new Promise(resolve => { signal = resolve; });
    const original = parkingRepository.lockParkingBlock;
    const spy = vi.spyOn(parkingRepository,"lockParkingBlock").mockImplementation((...args) => { signal(); return original(...args); });
    await db.application.query("BEGIN");
    try {
      await db.application.query("SELECT pbl_id FROM public.parking_blocks WHERE pbl_id=$1 FOR UPDATE",[id]);
      const pending = send(admin,`${path()}/${id}/cancel`).then(response => response);
      await reached;
      const row = (await db.application.query(`INSERT INTO public.reservations (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
        VALUES ($1,$2,$3,clock_timestamp(),'confirmed',0) RETURNING rsv_id`,[users.get("free"),id,fixtures.venues.full.est_id])).rows[0];
      await db.application.query("COMMIT");
      expect((await pending).status).toBe(200);
      expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1",[row.rsv_id])).rows[0].rsv_status).toBe("cancelled");
    } finally { spy.mockRestore(); await db.application.query("ROLLBACK"); }
  });
  it("rechecks a real confirmation before full cancellation after the block lock wait", async () => {
    const admin = await login("admin"), user = await login("user"), id = await create();
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservationsRepository.insertParkingReservation, lock = parkingRepository.lockParkingBlock;
    const insertSpy = vi.spyOn(reservationsRepository, "insertParkingReservation").mockImplementationOnce(async (...args) => {
      const reservation = await insert(...args); held.resolve(); await release.promise; return reservation;
    });
    let locks = 0;
    const lockSpy = vi.spyOn(parkingRepository, "lockParkingBlock").mockImplementation(async (...args) => {
      if (++locks === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const confirmation = send(user, `/api/v1/parking-blocks/${id}/reservations`).then(result => result); let cancellation;
    try {
      await waitForSignal(held.promise);
      cancellation = send(admin, `${path()}/${id}/cancel`).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      expect((await confirmation).status).toBe(201); expect((await cancellation).status).toBe(200);
      const rows = (await db.owner.query("SELECT rsv_id,rsv_status,rsv_cancellation_origin FROM public.reservations WHERE rsv_pbl_id=$1", [id])).rows;
      expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ rsv_status: "cancelled", rsv_cancellation_origin: "resource_cancellation" });
      const movements = (await db.owner.query("SELECT cmv_operation_type,cmv_amount,cmv_balance_after FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [rows[0].rsv_id])).rows;
      expect(movements).toEqual([{ cmv_operation_type: "reservation_consumption", cmv_amount: 10, cmv_balance_after: 90 },
        { cmv_operation_type: "reservation_refund", cmv_amount: 10, cmv_balance_after: 100 }]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("user")])).rows[0].cac_balance).toBe(100);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_pbl_id=$1 AND orc_operation_type='cancel'", [id])).rows[0].n).toBe(1);
    } finally { insertSpy.mockRestore(); lockSpy.mockRestore(); }
  });
  it("serializes voluntary and administrative cancellation of one reservation after a real holder lock wait", async () => {
    const admin = await login("admin"), user = await login("user"), id = await create(), reservation = await reserve(id, "user", 11);
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const cancel = reservationsRepository.cancelOwnReservation, lock = usersRepository.lockAdministrationUsers;
    const cancelSpy = vi.spyOn(reservationsRepository, "cancelOwnReservation").mockImplementationOnce(async (...args) => {
      const result = await cancel(...args); held.resolve(); await release.promise; return result;
    });
    let locks = 0;
    const lockSpy = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (++locks === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const own = send(user, `/api/v1/me/reservations/${reservation}/cancel`).then(result => result); let managed;
    try {
      await waitForSignal(held.promise);
      managed = send(admin, `/api/v1/establishments/${fixtures.venues.full.est_id}/reservations/${reservation}/cancel`).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      expect((await own).status).toBe(200); expect((await managed).status).toBe(409);
      const moves = (await db.owner.query("SELECT cmv_operation_type,cmv_amount FROM public.credit_movements WHERE cmv_rsv_id=$1 ORDER BY cmv_id", [reservation])).rows;
      expect(moves).toEqual([{ cmv_operation_type: "reservation_consumption", cmv_amount: 11 }, { cmv_operation_type: "reservation_refund", cmv_amount: 11 }]);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_rsv_id=$1", [reservation])).rows[0].n).toBe(0);
    } finally { cancelSpy.mockRestore(); lockSpy.mockRestore(); }
  });
  it("serializes refunds of two reservations belonging to the same account", async () => {
    const user = await login("user"), secondSession = await login("user"), firstBlock = await create(), secondBlock = await create();
    const first = await reserve(firstBlock, "user", 11), second = await reserve(secondBlock, "user", 9);
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const cancel = reservationsRepository.cancelOwnReservation, lock = usersRepository.lockAdministrationUsers;
    const cancelSpy = vi.spyOn(reservationsRepository, "cancelOwnReservation").mockImplementationOnce(async (...args) => {
      const result = await cancel(...args); held.resolve(); await release.promise; return result;
    });
    let locks = 0;
    const lockSpy = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (++locks === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const one = send(user, `/api/v1/me/reservations/${first}/cancel`).then(result => result); let two;
    try {
      await waitForSignal(held.promise); two = send(secondSession, `/api/v1/me/reservations/${second}/cancel`).then(result => result);
      await waitForLock(await waitForSignal(waiting.promise));
    } finally { release.resolve(); }
    try {
      expect((await one).status).toBe(200); expect((await two).status).toBe(200);
      const movements = (await db.owner.query("SELECT cmv_operation_type,cmv_amount,cmv_balance_after FROM public.credit_movements WHERE cmv_rsv_id=ANY($1::bigint[]) ORDER BY cmv_id", [[first, second]])).rows;
      expect(movements.map(row => row.cmv_balance_after)).toEqual([89, 80, 91, 100]);
      expect(movements.map(row => row.cmv_operation_type)).toEqual(["reservation_consumption", "reservation_consumption", "reservation_refund", "reservation_refund"]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("user")])).rows[0].cac_balance).toBe(100);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.reservations WHERE rsv_id=ANY($1::bigint[]) AND rsv_status='cancelled'", [[first, second]])).rows[0].n).toBe(2);
    } finally { cancelSpy.mockRestore(); lockSpy.mockRestore(); }
  });

});



