import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

const path = "/api/v1/credits/me", origin = "http://localhost:5173";
const historyPath = path + "/movements";
const promotionalPath = id => `/api/v1/establishments/${id}/credits`;
const promotionalHistoryPath = id => promotionalPath(id) + "/movements";
const administrativePath = id => `/api/v1/admin/users/${id}/credits`;
const administrativeHistoryPath = id => administrativePath(id) + "/movements";
const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
const password = "contraseña ficticia de saldo personal 🔑";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R04F01 / API-122–126 personal and promotional credits with isolated PostgreSQL", () => {
  let db, pool, app, store, restore;
  const marker = "balance-" + randomUUID(), users = new Map(), sessions = new Set(), movements = [], records = [];
  const related = {}, historyOrder = [], transferId = randomUUID();
  const previousTimezone = process.env.TZ;
  async function anonymous() {
    const agent = request.agent(app), response = await agent.get("/api/v1/auth/csrf").expect(200);
    return { agent, token: response.body.csrfToken };
  }
  async function login(label) {
    const context = await anonymous();
    await context.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ email: users.get(label).email, password }).expect(200);
    return context.agent;
  }
  const sessionRows = async () => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
  const problem = response => {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
  };

  beforeAll(async () => {
    process.env.TZ = "Pacific/Auckland";
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    for (const label of ["zero", "funded", "administrator"]) {
      const context = await anonymous(), email = `${marker}-${label}@example.test`;
      const response = await context.agent.post("/api/v1/users").set("Origin", origin).set("X-CSRF-Token", context.token)
        .send({ name: "Prueba", lastName: "Saldo", phone: "+34 000 000 000", email, password }).expect(201);
      users.set(label, { id: response.body.id, email });
    }
    // Controlled fixtures only: a recorded, audited increase supplies the nonzero balance.
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("administrator").id]);
      await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager' WHERE usr_id=$1", [users.get("funded").id]);
      const { rows: [account] } = await db.owner.query("UPDATE public.credit_accounts SET cac_balance=1250 WHERE cac_usr_id=$1 RETURNING cac_id", [users.get("funded").id]);
      const { rows: [movement] } = await db.owner.query(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_reason_type,cmv_comment,cmv_origin,cmv_usr_responsible_id,cmv_balance_after)
        VALUES ($1,clock_timestamp(),'admin_increase','credit',$2,1250,'other',$2,'human',$3,1250) RETURNING cmv_id`,
      [account.cac_id, marker, users.get("administrator").id]); movements.push(movement.cmv_id);
      const { rows: [record] } = await db.owner.query(`INSERT INTO public.operation_records
        (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_cmv_id)
        VALUES (clock_timestamp(),'credit_increase','human',$1,$2) RETURNING orc_id`,
      [users.get("administrator").id, movement.cmv_id]); records.push(record.orc_id);
      // Persisted references exercise the read contract, not business mutation services.
      related.establishment = (await db.owner.query(`INSERT INTO public.establishments(est_id,est_trade_name,est_address,est_active)
        OVERRIDING SYSTEM VALUE VALUES (9007199254740993,$1,'Fixture',false) RETURNING est_id`, [marker])).rows[0].est_id;
      related.account = (await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id,cac_balance) VALUES ($1,75) RETURNING cac_id", [related.establishment])).rows[0].cac_id;
      related.otherEstablishment = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active) VALUES ($1,'Fixture',false) RETURNING est_id", [marker + " other"])).rows[0].est_id;
      related.otherAccount = (await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id) VALUES ($1) RETURNING cac_id", [related.otherEstablishment])).rows[0].cac_id;
      related.membership = (await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get("funded").id])).rows[0].mbr_id;
      related.request = (await db.owner.query(`INSERT INTO public.membership_requests
        (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
         mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,
         mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
        VALUES ($1,'monthly','confirmed','2020-01-01T12:00Z','2020-01-01T12:00Z',$2,
          1,1,'2020-01-01T12:00Z','2020-01-01','2020-02-01',1,10,10,10) RETURNING mrq_id`,
      [users.get("funded").id, users.get("administrator").id])).rows[0].mrq_id;
      related.period = (await db.owner.query(`INSERT INTO public.membership_periods(mpe_id,mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
        OVERRIDING SYSTEM VALUE VALUES (9223372036854775807,$1,$2,'monthly','2020-01-01','2020-02-01') RETURNING mpe_id`,
      [related.membership, related.request])).rows[0].mpe_id;
      related.parking = (await db.owner.query(`INSERT INTO public.parking_blocks(pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
        VALUES ($1,'2030-03-10T12:00Z','2030-03-10T13:00Z',2,10,false) RETURNING pbl_id`, [related.establishment])).rows[0].pbl_id;
      related.reservation = (await db.owner.query(`INSERT INTO public.reservations
        (rsv_id,rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin,rsv_usr_cancelled_by_id)
        OVERRIDING SYSTEM VALUE VALUES (9007199254740995,$1,$2,$3,'2030-03-03T10:00Z','cancelled',10,'2030-03-04T10:00Z','user',$1) RETURNING rsv_id`,
      [users.get("funded").id, related.parking, related.establishment])).rows[0].rsv_id;
      async function fixtureMovements(sql, values) {
        const { rows } = await db.owner.query(sql, values); movements.push(...rows.map(row => row.cmv_id)); return rows;
      }
      const [allocation] = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_mpe_id,cmv_allocation_month,cmv_balance_after)
        VALUES ($1,'2030-02-28T23:30:00-03:00','membership_allocation','credit',$2,1200,'system',$3,'2020-01-01',2450) RETURNING cmv_id`,
      [account.cac_id, marker, related.period]);
      const [promotionalIncrease] = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_usr_responsible_id,cmv_reason_type,cmv_comment,cmv_balance_after)
        VALUES ($1,'2030-03-02T09:00:00+02:00','admin_increase','credit',$2,100,'human',$3,'other',$2,100) RETURNING cmv_id`,
      [related.account, marker, users.get("administrator").id]);
      related.promotionalIncrease = promotionalIncrease.cmv_id;
      const transfers = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_usr_responsible_id,cmv_transfer_operation_id,cmv_balance_after)
        VALUES ($1,'2030-03-02T10:00:00.456+02:00','promotional_transfer','debit',$3,25,'human',$4,$5,75),
          ($2,'2030-03-02T10:00:00.456+02:00','promotional_transfer','credit',$3,25,'human',$4,$5,2475) RETURNING cmv_id,cmv_direction`,
      [related.account, account.cac_id, marker, users.get("administrator").id, transferId]);
      related.promotionalTransfer = transfers.find(row => row.cmv_direction === "debit").cmv_id;
      const [consumption] = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_id,cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_usr_responsible_id,cmv_rsv_id,cmv_balance_after)
        OVERRIDING SYSTEM VALUE VALUES (9007199254740997,$1,'2030-03-03T10:00Z','reservation_consumption','debit',$2,10,'human',$3,$4,2465) RETURNING cmv_id`,
      [account.cac_id, marker, users.get("funded").id, related.reservation]);
      const [refund] = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_id,cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_rsv_id,cmv_cmv_original_consumption_id,cmv_balance_after)
        OVERRIDING SYSTEM VALUE VALUES (9223372036854775807,$1,'2030-03-04T10:00Z','reservation_refund','credit',$2,10,'system',$3,$4,2475) RETURNING cmv_id`,
      [account.cac_id, marker, related.reservation, consumption.cmv_id]);
      const [decrease] = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_usr_responsible_id,cmv_reason_type,cmv_comment,cmv_balance_after)
        VALUES ($1,'2030-03-04T10:00Z','admin_decrease','debit',$2,5,'human',$3,'correction',$2,2470) RETURNING cmv_id`,
      [account.cac_id, marker, users.get("administrator").id]);
      const bulk = await fixtureMovements(`INSERT INTO public.credit_movements
        (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_origin,cmv_usr_responsible_id,cmv_reason_type,cmv_comment,cmv_balance_after)
        SELECT $1,'2030-03-05T10:00Z','admin_increase','credit',$2,1,'human',$3,'promotion',$2,2470+i
        FROM generate_series(1,21) i ORDER BY i RETURNING cmv_id`, [account.cac_id, marker, users.get("administrator").id]);
      historyOrder.push(...bulk.map(row => row.cmv_id).reverse(), refund.cmv_id, decrease.cmv_id, consumption.cmv_id,
        transfers.find(row => row.cmv_direction === "credit").cmv_id, allocation.cmv_id, movement.cmv_id);
      await db.owner.query("UPDATE public.credit_accounts SET cac_balance=2491 WHERE cac_id=$1", [account.cac_id]);
      await db.owner.query("COMMIT");
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
  });
  beforeEach(() => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = [...users.values()].map(user => user.id);
        const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids])).rows;
        expect(owned).toHaveLength(ids.length); expect(owned.every(user => user.usr_email.startsWith(marker))).toBe(true);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_id=ANY($1::bigint[])", [records]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_id=ANY($1::bigint[])", [movements]);
        if (related.reservation) await db.owner.query("DELETE FROM public.reservations WHERE rsv_id=$1", [related.reservation]);
        if (related.parking) await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=$1", [related.parking]);
        if (related.period) await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_id=$1", [related.period]);
        if (related.request) await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=$1", [related.request]);
        if (related.membership) await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=$1", [related.membership]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
        if (related.account) await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=$1", [related.account]);
        if (related.otherAccount) await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=$1", [related.otherAccount]);
        if (related.establishment) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [related.establishment]);
        if (related.otherEstablishment) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [related.otherEstablishment]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.clearRequestLimits({ emails: [...users.values()].map(user => user.email) });
        await db.verifyRestored();
      }
    } finally {
      restore?.(); await db?.close();
      if (previousTimezone === undefined) delete process.env.TZ; else process.env.TZ = previousTimezone;
    }
  });

  it("reads exact zero/nonzero personal balances for active accounts without membership or side effects", async () => {
    const zero = await login("zero"), funded = await login("funded"), administrator = await login("administrator");
    const before = await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"]), stored = await sessionRows();
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.membership_periods WHERE mpe_end_date>CURRENT_DATE")).rows[0].n).toBe(0);
    for (const [agent, balance] of [[zero, 0], [funded, 2491], [administrator, 0]]) {
      const response = await agent.get(path).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ balance }); expect(typeof response.body.balance).toBe("number");
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
    expect(await sessionRows()).toEqual(stored);
  });

  it("rejects account selectors and unknown/repeated parameters without disclosing another user's balance", async () => {
    const agent = await login("zero"), other = users.get("funded").id;
    const before = await db.snapshot(["credit_accounts", "credit_movements", "operation_records"]);
    for (const query of [`userId=${other}`, `accountId=${other}`, `id=${other}&id=${other}`, "page=1"]) {
      const response = await agent.get(path + "?" + query).expect(400); problem(response);
      expect(response.body.errors[0]).toMatchObject({ source: "query", code: "unknown_field" });
      expect(response.body.balance).toBeUndefined();
    }
    expect((await agent.get(path).set("X-User-Id", other).expect(200)).body).toEqual({ balance: 0 });
    expect(await db.snapshot(["credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
  });

  it("denies missing/tampered authentication and revalidates inactive accounts and obsolete roles", async () => {
    const stored = await sessionRows();
    for (const endpoint of [path, historyPath]) {
      problem(await request(app).get(endpoint).expect(401));
      problem(await request(app).get(endpoint).set("Cookie", "caferacer.sid=tampered").expect(401));
    }
    expect(await sessionRows()).toEqual(stored);
    for (const change of ["inactive", "role"]) {
      const agent = await login("zero");
      try {
        await db.owner.query("UPDATE public.users SET usr_active=$2,usr_administrative_role=$3 WHERE usr_id=$1",
          [users.get("zero").id, change !== "inactive", change === "role" ? "establishment_manager" : null]);
        for (const endpoint of [path, historyPath]) problem(await agent.get(endpoint).expect(401));
      } finally {
        await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=NULL WHERE usr_id=$1", [users.get("zero").id]);
      }
    }
  });

  it("returns 404 for a missing credit account instead of inventing a balance or creating an account", async () => {
    const agent = await login("zero"), administrator = await login("administrator"), userId = users.get("zero").id;
    const { rows: [account] } = await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=$1 RETURNING *", [userId]);
    try {
      for (const endpoint of [path, historyPath]) problem(await agent.get(endpoint).expect(404));
      problem(await administrator.get(administrativePath(userId)).expect(404));
      problem(await administrator.get(administrativeHistoryPath(userId)).expect(404));
      expect((await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [userId])).rows).toEqual([]);
    } finally {
      await db.owner.query(`INSERT INTO public.credit_accounts(cac_id,cac_usr_id,cac_balance)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3)`, [account.cac_id, userId, account.cac_balance]);
    }
  });

  it("paginates real personal movements in timestamp/ID descending order without changing data or sessions", async () => {
    const agent = await login("funded"), empty = await login("zero"), administrator = await login("administrator");
    const tables = ["users", "credit_accounts", "credit_movements", "operation_records", "memberships", "membership_periods", "membership_requests", "reservations", "parking_blocks"];
    const before = await db.snapshot(tables), stored = await sessionRows();
    const first = await agent.get(historyPath).expect(200).expect("Cache-Control", "no-store");
    expect(first.body.pagination).toEqual({ page: 1, pageSize: 20, hasNextPage: true });
    expect(first.body.items.map(item => item.id)).toEqual(historyOrder.slice(0, 20));
    expect(first.headers["set-cookie"]).toBeUndefined();
    const second = await agent.get(historyPath + "?page=2").expect(200);
    expect(second.body.pagination).toEqual({ page: 2, pageSize: 20, hasNextPage: false });
    expect(second.body.items.map(item => item.id)).toEqual(historyOrder.slice(20));
    const all = await agent.get(historyPath + "?pageSize=100").expect(200);
    expect(all.body.items.map(item => item.id)).toEqual(historyOrder); expect(all.body.pagination.hasNextPage).toBe(false);
    expect((await agent.get(historyPath + "?page=3").expect(200)).body)
      .toEqual({ items: [], pagination: { page: 3, pageSize: 20, hasNextPage: false } });
    for (const own of [empty, administrator]) {
      const response = await own.get(historyPath).set("X-User-Id", users.get("funded").id).expect(200);
      expect(response.body).toEqual({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("serializes CreditMovement with UTC instants, calendar dates, BIGINT strings and only applicable references", async () => {
    const agent = await login("funded");
    const { body } = await agent.get(historyPath + "?pageSize=100").expect(200);
    const details = { membershipPeriodId: null, allocationMonth: null, reservationId: null, originalConsumptionId: null,
      transferOperationId: null, establishmentId: null, recipientId: null };
    for (const item of body.items) {
      expect(Object.keys(item).sort()).toEqual(["id", "occurredAt", "operationType", "direction", "amount", "balanceAfter", "concept", "origin", "reasonType", "comment", "details"].sort());
      expect(typeof item.id).toBe("string"); expect(item.occurredAt).toMatch(/Z$/u);
      expect(Number.isInteger(item.amount) && item.amount > 0).toBe(true); expect(Number.isInteger(item.balanceAfter) && item.balanceAfter >= 0).toBe(true);
    }
    const original = body.items.find(item => item.id === historyOrder.at(-1));
    expect(original).toEqual({ id: historyOrder.at(-1), occurredAt: expect.stringMatching(/Z$/u), operationType: "admin_increase",
      direction: "credit", amount: 1250, balanceAfter: 1250, concept: marker, origin: "human", reasonType: "other", comment: marker, details: null });
    const allocation = body.items.find(item => item.operationType === "membership_allocation");
    expect(allocation).toMatchObject({ occurredAt: "2030-03-01T02:30:00.000Z", origin: "system", reasonType: null, comment: null,
      details: { ...details, membershipPeriodId: "9223372036854775807", allocationMonth: "2020-01-01" } });
    const transfer = body.items.find(item => item.operationType === "promotional_transfer");
    expect(transfer).toMatchObject({ occurredAt: "2030-03-02T08:00:00.456Z", direction: "credit", amount: 25, balanceAfter: 2475,
      origin: "human", reasonType: null, comment: null,
      details: { ...details, transferOperationId: transferId, establishmentId: "9007199254740993", recipientId: users.get("funded").id } });
    const consumption = body.items.find(item => item.operationType === "reservation_consumption");
    expect(consumption).toMatchObject({ id: "9007199254740997", direction: "debit", origin: "human",
      details: { ...details, reservationId: "9007199254740995" } });
    const refund = body.items.find(item => item.operationType === "reservation_refund");
    expect(refund).toMatchObject({ id: "9223372036854775807", direction: "credit", origin: "system", reasonType: null, comment: null,
      details: { ...details, reservationId: "9007199254740995", originalConsumptionId: "9007199254740997" } });
    expect(body.items.find(item => item.operationType === "admin_decrease")).toMatchObject({ direction: "debit", reasonType: "correction", comment: marker, details: null });
    expect(JSON.stringify(body)).not.toMatch(/cmv_|cac_|usr_|responsible|password|email/u);
  });

  it("rejects invalid pagination and unknown/repeated selectors before querying the history", async () => {
    const agent = await login("funded"), before = await sessionRows();
    const sql = vi.spyOn(pool, "query");
    for (const query of ["page=0", "page=-1", "page=1.5", "page=1e2", "page=9007199254740992", "pageSize=101",
      "pageSize=", "page=1&page=2", "pageSize=20&pageSize=2", "sort=id", "accountId=1", "userId=1"]) {
      problem(await agent.get(historyPath + "?" + query).expect(400));
    }
    expect(sql.mock.calls.map(([statement]) => statement)
      .filter(statement => /public\.(users|credit_accounts|credit_movements)/u.test(statement))).toEqual([]);
    expect(await sessionRows()).toEqual(before);
  });

  it("reads only the promotional balance for the general administrator and assigned manager, preserving public reads", async () => {
    const administrator = await login("administrator");
    try {
      await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [users.get("funded").id, related.establishment]);
      const manager = await login("funded"), stored = await sessionRows();
      const before = await db.snapshot(["credit_accounts", "credit_movements", "operation_records"]);
      for (const [agent, id, balance] of [[administrator, related.establishment, 75], [administrator, related.otherEstablishment, 0], [manager, related.establishment, 75]]) {
        const response = await agent.get(promotionalPath(id)).expect(200).expect("Cache-Control", "no-store");
        expect(response.body).toEqual({ balance }); expect(response.headers["set-cookie"]).toBeUndefined();
      }
      const load = vi.spyOn(store, "get");
      await administrator.get("/api/v1/health").expect(200);
      expect((await administrator.get("/api/v1/establishments").expect(200)).body).toEqual({ items: [] });
      await administrator.get(`/api/v1/establishments/${related.establishment}`).expect(404);
      expect(load).not.toHaveBeenCalled();
      expect(await db.snapshot(["credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
      expect(await sessionRows()).toEqual(stored);
    } finally { await db.owner.query("UPDATE public.users SET usr_est_managed_id=NULL WHERE usr_id=$1", [users.get("funded").id]); }
  });

  it("denies anonymous/ordinary/unassigned/other-establishment access and revalidates active state and assignment", async () => {
    const endpoint = promotionalPath(related.establishment);
    problem(await request(app).get(endpoint).expect(401));
    problem(await request(app).get(endpoint).set("Cookie", "caferacer.sid=tampered").expect(401));
    problem(await (await login("zero")).get(endpoint).expect(403));
    problem(await (await login("funded")).get(endpoint).expect(403));
    try {
      await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [users.get("funded").id, related.establishment]);
      const assigned = await login("funded");
      problem(await assigned.get(promotionalPath(related.otherEstablishment)).expect(403));
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("funded").id]);
      problem(await assigned.get(endpoint).expect(401));
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_est_managed_id=$2 WHERE usr_id=$1", [users.get("funded").id, related.otherEstablishment]);
      problem(await assigned.get(promotionalPath(related.otherEstablishment)).expect(401));
      expect((await (await login("funded")).get(promotionalPath(related.otherEstablishment)).expect(200)).body).toEqual({ balance: 0 });
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true,usr_est_managed_id=NULL WHERE usr_id=$1", [users.get("funded").id]); }
  });

  it("validates the promotional identifier and empty query contract and returns 404 for a missing resource", async () => {
    const administrator = await login("administrator");
    for (const id of ["0", "01", "-1", "9223372036854775808", "%ZZ"]) problem(await administrator.get(promotionalPath(id)).expect(400));
    for (const query of ["page=1", "accountId=1", "id=1&id=2"]) problem(await administrator.get(promotionalPath(related.establishment) + "?" + query).expect(400));
    problem(await administrator.get(promotionalPath("9223372036854775806")).expect(404));
  });

  it("paginates promotional movements for authorized actors without revealing personal balances or changing data", async () => {
    const administrator = await login("administrator"), endpoint = promotionalHistoryPath(related.establishment);
    try {
      await db.owner.query("UPDATE public.users SET usr_est_managed_id=$2 WHERE usr_id=$1", [users.get("funded").id, related.establishment]);
      const manager = await login("funded");
      const before = await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"]), stored = await sessionRows();
      const response = await manager.get(endpoint).expect(200).expect("Cache-Control", "no-store");
      expect(response.headers["set-cookie"]).toBeUndefined();
      const items = [
        { id: related.promotionalTransfer, occurredAt: "2030-03-02T08:00:00.456Z", operationType: "promotional_transfer",
          direction: "debit", amount: 25, balanceAfter: 75, concept: marker, origin: "human", reasonType: null, comment: null,
          details: { membershipPeriodId: null, allocationMonth: null, reservationId: null, originalConsumptionId: null,
            transferOperationId: transferId, establishmentId: related.establishment, recipientId: users.get("funded").id } },
        { id: related.promotionalIncrease, occurredAt: "2030-03-02T07:00:00.000Z", operationType: "admin_increase",
          direction: "credit", amount: 100, balanceAfter: 100, concept: marker, origin: "human", reasonType: "other", comment: marker, details: null },
      ];
      expect(response.body).toEqual({ items, pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      expect((await administrator.get(endpoint).expect(200)).body).toEqual(response.body);
      for (const page of [1, 2, 3]) {
        expect((await manager.get(endpoint + `?page=${page}&pageSize=1`).expect(200)).body).toEqual({
          items: items.slice(page - 1, page), pagination: { page, pageSize: 1, hasNextPage: page === 1 },
        });
      }
      expect((await administrator.get(promotionalHistoryPath(related.otherEstablishment)).expect(200)).body)
        .toEqual({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      problem(await manager.get(promotionalHistoryPath(related.otherEstablishment)).expect(403));
      expect(await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
      expect(await sessionRows()).toEqual(stored);
    } finally { await db.owner.query("UPDATE public.users SET usr_est_managed_id=NULL WHERE usr_id=$1", [users.get("funded").id]); }
  });

  it("rejects unauthenticated or unauthorized promotional history reads and invalid identifiers or pagination", async () => {
    const endpoint = promotionalHistoryPath(related.establishment);
    problem(await request(app).get(endpoint).expect(401));
    problem(await (await login("zero")).get(endpoint).expect(403));
    problem(await (await login("funded")).get(endpoint).expect(403));
    const administrator = await login("administrator");
    for (const id of ["0", "%ZZ"]) problem(await administrator.get(promotionalHistoryPath(id)).expect(400));
    for (const query of ["page=0", "pageSize=101", "page=1&page=2", "accountId=1"]) {
      problem(await administrator.get(endpoint + "?" + query).expect(400));
    }
    problem(await administrator.get(promotionalHistoryPath("9223372036854775806")).expect(404));
  });

  it("reads real personal balances administratively, including inactive targets and expired memberships, without effects", async () => {
    const administrator = await login("administrator");
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("zero").id]);
      const before = await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"]), stored = await sessionRows();
      for (const [label, balance] of [["zero", 0], ["funded", 2491]]) {
        const response = await administrator.get(administrativePath(users.get(label).id))
          .set("X-User-Id", users.get("administrator").id).expect(200).expect("Cache-Control", "no-store");
        expect(response.body).toEqual({ balance }); expect(response.headers["set-cookie"]).toBeUndefined();
      }
      expect(await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
      expect(await sessionRows()).toEqual(stored);
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("zero").id]); }
  });

  it("restricts administrative balances to general administrators and validates identifiers and query parameters", async () => {
    const endpoint = administrativePath(users.get("funded").id);
    problem(await request(app).get(endpoint).expect(401));
    for (const label of ["zero", "funded"]) problem(await (await login(label)).get(endpoint).expect(403));
    const administrator = await login("administrator");
    for (const id of ["0", "01", "9223372036854775808", "%ZZ"]) problem(await administrator.get(administrativePath(id)).expect(400));
    for (const query of ["page=1", "userId=1&userId=2"]) problem(await administrator.get(endpoint + "?" + query).expect(400));
    problem(await administrator.get(administrativePath("9223372036854775806")).expect(404));
  });

  it("paginates the target's personal history administratively even when inactive, without changing data or sessions", async () => {
    const administrator = await login("administrator"), userId = users.get("funded").id;
    const endpoint = administrativeHistoryPath(userId);
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [userId]);
      const before = await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"]), stored = await sessionRows();
      const first = await administrator.get(endpoint).expect(200).expect("Cache-Control", "no-store");
      expect(first.headers["set-cookie"]).toBeUndefined();
      expect(first.body.pagination).toEqual({ page: 1, pageSize: 20, hasNextPage: true });
      expect(first.body.items.map(item => item.id)).toEqual(historyOrder.slice(0, 20));
      const second = await administrator.get(endpoint + "?page=2").expect(200);
      expect(second.body.pagination).toEqual({ page: 2, pageSize: 20, hasNextPage: false });
      expect(second.body.items.map(item => item.id)).toEqual(historyOrder.slice(20));
      expect(second.body.items.find(item => item.operationType === "promotional_transfer"))
        .toMatchObject({ direction: "credit", balanceAfter: 2475, details: { recipientId: userId, establishmentId: related.establishment } });
      expect((await administrator.get(administrativeHistoryPath(users.get("zero").id)).expect(200)).body)
        .toEqual({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      expect(await db.snapshot(["users", "credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
      expect(await sessionRows()).toEqual(stored);
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [userId]); }
  });

  it("restricts administrative histories to general administrators and rejects invalid requests", async () => {
    const endpoint = administrativeHistoryPath(users.get("funded").id);
    problem(await request(app).get(endpoint).expect(401));
    for (const label of ["zero", "funded"]) problem(await (await login(label)).get(endpoint).expect(403));
    const administrator = await login("administrator");
    for (const id of ["0", "%ZZ"]) problem(await administrator.get(administrativeHistoryPath(id)).expect(400));
    for (const query of ["page=0", "pageSize=101", "page=1&page=2", "userId=1"]) {
      problem(await administrator.get(endpoint + "?" + query).expect(400));
    }
    problem(await administrator.get(administrativeHistoryPath("9223372036854775806")).expect(404));
  });
});
