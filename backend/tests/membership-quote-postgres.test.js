import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";
import * as creditsRepository from "../src/modules/credits/credits.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R03 / membership queries with isolated PostgreSQL", () => {
  let db, restore, pool, app, store, repository, allocate;
  const users = new Map(), sessions = new Set(), memberships = [], periods = [], historicalRequests = [];
  const marker = "quote-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia de membresía 🔑";
  const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
  const ownPath = "/api/v1/memberships/me", path = ownPath + "/quote", endpoint = path + "?plan=semiannual";
  const requestsPath = "/api/v1/membership-requests";
  const adminPath = "/api/v1/admin/membership-requests";
  const cronPath = "/api/internal/cron/membership-credits", cronSecret = randomBytes(32).toString("base64url");
  const cron = () => request(app).get(cronPath).set("Authorization", `Bearer ${cronSecret}`);
  const email = label => `${marker}-${label}@example.test`;
  const tables = ["users", "memberships", "membership_requests", "membership_periods", "credit_accounts", "credit_movements", "operation_records"];
  const sessionRows = async () => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
  const problem = response => {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
    expect(response.headers["set-cookie"]).toBeUndefined();
  };
  async function login(label) {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return agent;
  }
  async function requestContext(label, planCode = "semiannual") {
    const agent = await login(label), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const { plan, ...acceptedConditions } = (await agent.get(`${path}?plan=${planCode}`).expect(200)).body;
    return { agent, token, body: { plan, acceptedConditions } };
  }
  const post = (context, body = context.body) => context.agent.post(requestsPath)
    .set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send(JSON.stringify(body));
  const patch = (context, id, body) => context.agent.patch(`${requestsPath}/${id}`)
    .set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send(JSON.stringify(body));
  const confirm = (context, id, version = 1) => context.agent.post(`${adminPath}/${id}/confirm`)
    .set("Origin", origin).set("X-CSRF-Token", context.token).send({ conditionsVersion: version });
  async function clearConfirmations() {
    const ids = [...users.values()];
    await db.owner.query(`DELETE FROM public.operation_records WHERE orc_mbr_id IN
      (SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=ANY($1::bigint[]))`, [ids]);
    await db.owner.query(`DELETE FROM public.credit_movements WHERE cmv_cac_id IN
      (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]))`, [ids]);
    await db.owner.query(`DELETE FROM public.membership_periods WHERE mpe_mbr_id IN
      (SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=ANY($1::bigint[])) AND NOT(mpe_id=ANY($2::bigint[]))`, [ids, periods.map(period => period.id)]);
    await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_usr_id=ANY($1::bigint[]) AND NOT(mrq_id=ANY($2::bigint[]))", [ids, historicalRequests]);
    await db.owner.query("DELETE FROM public.memberships WHERE mbr_usr_id=ANY($1::bigint[]) AND NOT(mbr_id=ANY($2::bigint[]))", [ids, memberships]);
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=0 WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
  }
  async function clearPending() {
    await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_usr_id=ANY($1::bigint[]) AND mrq_status='pending'", [[...users.values()]]);
  }
  async function waitForLock(pid) {
    const deadline = performance.now() + 3000;
    while (performance.now() < deadline) {
      if ((await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    vi.setSystemTime(new Date("2030-10-15T10:00:00Z"));
    ({ pool } = await import("../src/db/pool.js"));
    repository = await import("../src/modules/memberships/memberships.repository.js");
    ({ assignMembershipCreditsForMonth: allocate } = await import("../src/modules/credits/credits.service.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    const hash = await hashPassword(password);
    for (const [label, role] of [["initial", null], ["active", "establishment_manager"], ["expired", "general_administrator"]]) {
      const { rows: [row] } = await db.owner.query(`INSERT INTO public.users
        (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_administrative_role)
        VALUES ('Prueba','Membresía','+34 000',$1,$2,$3) RETURNING usr_id`, [email(label), hash, role]);
      users.set(label, row.usr_id);
      await db.owner.query("INSERT INTO public.credit_accounts(cac_usr_id) VALUES ($1)", [row.usr_id]);
    }
    for (const label of ["active", "expired"]) {
      const { rows: [row] } = await db.owner.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [users.get(label)]);
      memberships.push(row.mbr_id);
    }
    // Confirmed period fixtures only; no confirmation or acceptance business operation.
    for (const [label, start, end, confirmed] of [["active", "2030-08-01", "2030-11-01", "2030-08-01T10:00Z"],
      ["active", "2030-11-01", "2031-02-01", "2030-10-01T10:00Z"], ["expired", "2029-10-01", "2030-01-01", "2029-10-01T10:00Z"]]) {
      const { rows: [row] } = await db.owner.query(`INSERT INTO public.membership_requests
        (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
         mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,
         mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
        VALUES ($1,'quarterly','confirmed',$3,$3,$2,1,1,$3,$4,$5,3,27,9,27) RETURNING mrq_id`,
      [users.get(label), users.get("expired"), confirmed, confirmed.slice(0, 10), end]);
      historicalRequests.push(row.mrq_id);
      const { rows: [period] } = await db.owner.query(`INSERT INTO public.membership_periods(mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
        VALUES ($1,$2,'quarterly',$3,$4) RETURNING mpe_id`, [memberships[label === "active" ? 0 : 1], row.mrq_id, start, end]);
      periods.push({ id: period.mpe_id, plan: "quarterly", startDate: start, endDate: end });
    }
  });
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", cronSecret);
    vi.setSystemTime(new Date("2030-10-15T10:00:00Z"));
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = [...users.values()];
        const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids])).rows;
        expect(owned).toHaveLength(ids.length); expect(owned.every(row => row.usr_email.startsWith(marker))).toBe(true);
        await clearConfirmations();
        await db.owner.query("DELETE FROM public.membership_periods WHERE mpe_mbr_id=ANY($1::bigint[])", [memberships]);
        await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.memberships WHERE mbr_id=ANY($1::bigint[])", [memberships]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
      }
    } finally { vi.useRealTimers(); vi.unstubAllEnvs(); restore?.(); await db?.close(); }
  });

  it("quotes only the authenticated owner's real coverage for all three contexts without changing data or sessions", async () => {
    const actors = [];
    for (const label of ["initial", "active", "expired"]) actors.push(await login(label));
    const before = await db.snapshot(tables), stored = await sessionRows();
    for (const [index, agent] of actors.entries()) {
      const response = await agent.get(endpoint).set("X-User-Id", users.get("active")).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ plan: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00",
        referenceDate: "2030-10-15", endDate: index === 1 ? "2031-08-01" : "2031-04-01", estimatedAmountEur: index === 1 ? "48.00" : "44.39" });
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("rejects invalid sessions, inactive actors and invalid, repeated or client-authoritative parameters", async () => {
    for (const target of [endpoint, ownPath]) {
      problem(await request(app).get(target).expect(401));
      problem(await request(app).get(target).set("Cookie", "caferacer.sid=tampered").expect(401));
    }
    const agent = await login("initial"), before = await db.snapshot(tables), stored = await sessionRows();
    for (const query of ["", "?plan=", "?plan=MONTHLY", "?plan=monthly&plan=annual", "?plan[]=monthly",
      "?plan=monthly&referenceDate=2030-10-15", "?plan=monthly&userId=1", "?plan=monthly&totalPriceEur=1.00"]) {
      problem(await agent.get(path + query).expect(400));
    }
    for (const query of ["?plan=semiannual", "?userId=1&userId=2", "?page=1"]) problem(await agent.get(ownPath + query).expect(400));
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("initial")]);
      for (const target of [endpoint, ownPath]) problem(await agent.get(target).expect(401));
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("initial")]); }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("returns absent, active/future and expired personal memberships with exact period representations and no effects", async () => {
    const actors = [];
    for (const label of ["initial", "active", "expired"]) actors.push(await login(label));
    const before = await db.snapshot(tables), stored = await sessionRows();
    const expected = [null, { id: memberships[0], active: true, currentPeriod: periods[0], latestPeriod: periods[1] },
      { id: memberships[1], active: false, currentPeriod: null, latestPeriod: periods[2] }];
    for (const [index, agent] of actors.entries()) {
      const response = await agent.get(ownPath).set("X-User-Id", users.get("active")).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ membership: expected[index], pendingRequest: null });
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("respects Madrid exclusive ends and consecutive future starts without changing confirmed periods", async () => {
    vi.setSystemTime(new Date("2029-12-31T22:59:59Z"));
    const expired = await login("expired");
    const before = await db.snapshot(tables), stored = await sessionRows();
    expect((await expired.get(ownPath).expect(200)).body.membership)
      .toEqual({ id: memberships[1], active: true, currentPeriod: periods[2], latestPeriod: periods[2] });
    vi.setSystemTime(new Date("2029-12-31T23:00:00Z"));
    expect((await expired.get(ownPath).expect(200)).body.membership)
      .toEqual({ id: memberships[1], active: false, currentPeriod: null, latestPeriod: periods[2] });
    expect(await sessionRows()).toEqual(stored);
    vi.setSystemTime(new Date("2030-10-31T23:00:00Z"));
    const active = await login("active"), renewedSession = await sessionRows();
    expect((await active.get(ownPath).expect(200)).body.membership)
      .toEqual({ id: memberships[0], active: true, currentPeriod: periods[1], latestPeriod: periods[1] });
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(renewedSession);
  });

  it("reads persisted pending conditions and derives acceptance without silently replacing prices, dates or versions", async () => {
    const pending = new Map();
    try {
      for (const [label, requestedAt, referenceDate, endDate, amount, version, acceptedVersion, updatedAt] of [
        ["initial", "2030-10-15T08:00:00Z", "2030-10-15", "2031-04-01", "44.39", 1, 1, null],
        ["active", "2030-10-15T08:00:00Z", "2030-10-15", "2031-08-01", "48.00", 2, 1, "2030-10-15T09:00:00Z"],
        ["expired", "2029-12-15T08:00:00Z", "2029-12-15", "2030-07-01", "48.00", 1, 1, null],
      ]) {
        const { rows: [row] } = await db.owner.query(`INSERT INTO public.membership_requests
          (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_reference_date,mrq_end_date,mrq_estimated_amount_eur,
           mrq_conditions_version,mrq_accepted_version,mrq_conditions_updated_at,mrq_accepted_at,
           mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur)
          VALUES ($1,'semiannual','pending',$2,$3,$4,$5,$6,$7,$8,$2,6,48,8) RETURNING mrq_id`,
        [users.get(label), requestedAt, referenceDate, endDate, amount, version, acceptedVersion, updatedAt]);
        pending.set(label, { id: row.mrq_id, plan: "semiannual", status: "pending", requestedAt: new Date(requestedAt).toISOString(),
          conditionsVersion: version, acceptedVersion, conditionsUpdatedAt: updatedAt ? new Date(updatedAt).toISOString() : null,
          acceptedAt: new Date(requestedAt).toISOString(), conditions: { months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00",
            referenceDate, endDate, estimatedAmountEur: amount }, requiresAcceptance: label !== "initial" });
      }
      // October 15 -> 16 alters a fresh quote but not the conditions already accepted.
      vi.setSystemTime(new Date("2030-10-16T10:00:00Z"));
      const actors = [];
      for (const label of pending.keys()) actors.push([label, await login(label)]);
      let before = await db.snapshot(tables);
      const stored = await sessionRows();
      for (const [label, agent] of actors) {
        const response = await agent.get(ownPath).expect(200).expect("Cache-Control", "no-store");
        expect(response.body.pendingRequest).toEqual(pending.get(label));
        expect(response.body.membership === null).toBe(label === "initial");
        expect(response.headers["set-cookie"]).toBeUndefined();
      }
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
      // The model also permits absent acceptance and absent optional conditions.
      await db.owner.query(`UPDATE public.membership_requests SET mrq_accepted_version=NULL,mrq_accepted_at=NULL,
        mrq_reference_date=NULL,mrq_end_date=NULL,mrq_estimated_amount_eur=NULL WHERE mrq_id=$1`, [pending.get("initial").id]);
      before = await db.snapshot(tables);
      expect((await actors[0][1].get(ownPath).expect(200)).body.pendingRequest).toEqual({ ...pending.get("initial"),
        acceptedVersion: null, acceptedAt: null, conditions: { ...pending.get("initial").conditions,
          referenceDate: null, endDate: null, estimatedAmountEur: null }, requiresAcceptance: true });
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
    } finally { await db.owner.query("DELETE FROM public.membership_requests WHERE mrq_id=ANY($1::bigint[])", [[...pending.values()].map(row => row.id)]); }
  });

  it("creates accepted pending requests for initial, active and expired memberships without touching confirmed data", async () => {
    const contexts = [];
    for (const label of ["initial", "active", "expired"]) contexts.push(await requestContext(label));
    const before = await db.snapshot(tables), stored = await sessionRows();
    try {
      for (const context of contexts) {
        const response = await post(context).set("X-User-Id", users.get("active")).expect(201).expect("Cache-Control", "no-store");
        expect(response.body).toEqual({ id: expect.any(String), plan: "semiannual", status: "pending",
          requestedAt: "2030-10-15T10:00:00.000Z", acceptedAt: "2030-10-15T10:00:00.000Z",
          conditionsVersion: 1, acceptedVersion: 1, conditionsUpdatedAt: null,
          conditions: context.body.acceptedConditions, requiresAcceptance: false });
        expect(response.headers.location).toBeUndefined(); expect(response.headers["set-cookie"]).toBeUndefined();
        expect((await context.agent.get(ownPath).expect(200)).body.pendingRequest).toEqual(response.body);
      }
      const created = await db.snapshot(tables);
      expect(created.data.membership_requests.count).toBe(before.data.membership_requests.count + 3);
      const duplicateBaseline = await db.snapshot(tables);
      problem(await post(contexts[0]).expect(409));
      expect(await db.snapshot(tables)).toEqual(duplicateBaseline);
      delete before.data.membership_requests; delete created.data.membership_requests;
      expect(created).toEqual(before); expect(await sessionRows()).toEqual(stored);
    } finally { await clearPending(); }
  });

  it("rejects invalid JSON bodies and changed accepted conditions without persisting partial requests", async () => {
    const context = await requestContext("initial"), body = context.body;
    const before = await db.snapshot(tables), stored = await sessionRows();
    for (const invalid of [null, [], {}, { ...body, userId: users.get("active") }, { plan: "semiannual" },
      { ...body, acceptedConditions: { ...body.acceptedConditions, referenceDate: "2030-02-30" } },
      { ...body, acceptedConditions: { ...body.acceptedConditions, totalPriceEur: 48 } },
      { ...body, acceptedConditions: { ...body.acceptedConditions, unknown: true } }]) {
      problem(await post(context, invalid).expect(422));
    }
    problem(await context.agent.post(requestsPath).set("Origin", origin).set("X-CSRF-Token", context.token)
      .set("Content-Type", "application/json").send("{").expect(400));
    for (const changes of [{ months: 1 }, { totalPriceEur: "49.00" }, { monthlyPriceEur: "9.00" },
      { referenceDate: "2030-10-16" }, { endDate: "2031-05-01" }, { estimatedAmountEur: "1.00" }]) {
      problem(await post(context, { ...body, acceptedConditions: { ...body.acceptedConditions, ...changes } }).expect(409));
    }
    vi.setSystemTime(new Date("2030-10-16T10:00:00Z"));
    problem(await post(context).expect(409));
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("requires an active authenticated actor and CSRF, and rejects query parameters and unsupported media", async () => {
    const context = await requestContext("initial");
    const anonymous = request.agent(app), token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const before = await db.snapshot(tables), stored = await sessionRows();
    problem(await anonymous.post(requestsPath).set("Origin", origin).set("X-CSRF-Token", token).send(context.body).expect(401));
    for (const csrf of [null, "incorrect"]) {
      const pending = context.agent.post(requestsPath).set("Origin", origin);
      if (csrf) pending.set("X-CSRF-Token", csrf);
      problem(await pending.send(context.body).expect(403));
    }
    problem(await post(context).query({ userId: users.get("active") }).expect(400));
    problem(await context.agent.post(requestsPath).set("Origin", origin).set("X-CSRF-Token", context.token).type("text").send("plan=semiannual").expect(415));
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("initial")]);
      problem(await post(context).expect(401));
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("initial")]); }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it.each(["creation", "modification"])("serializes two overlapping requests during %s without losing an acceptance", async mode => {
    let id;
    if (mode === "modification") id = (await post(await requestContext("initial")).expect(201)).body.id;
    const first = await requestContext("initial", mode === "creation" ? "semiannual" : "quarterly");
    const second = await requestContext("initial", mode === "creation" ? "semiannual" : "annual");
    const send = context => mode === "creation" ? post(context) : patch(context, id, { ...context.body, conditionsVersion: 1 });
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const original = repository.lockMembershipUser;
    let calls = 0;
    vi.spyOn(repository, "lockMembershipUser").mockImplementation(async (client, ...args) => {
      const index = calls++;
      if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      const result = await original(client, ...args);
      if (index === 0) { held.resolve(); await release.promise; }
      return result;
    });
    const one = send(first).then(response => response);
    let two;
    try {
      await held.promise; two = send(second).then(response => response);
      await waitForLock(await waiting.promise);
    } finally { release.resolve(); }
    try {
      const responses = await Promise.all([one, two]);
      const success = mode === "creation" ? 201 : 200, version = mode === "creation" ? 1 : 2;
      expect(responses.map(response => response.status).sort()).toEqual([success, 409]);
      problem(responses.find(response => response.status === 409));
      const rows = (await db.owner.query("SELECT mrq_id,mrq_conditions_version,mrq_accepted_version FROM public.membership_requests WHERE mrq_usr_id=$1 AND mrq_status='pending'", [users.get("initial")])).rows;
      const winner = responses.find(response => response.status === success).body;
      expect(rows).toEqual([{ mrq_id: winner.id, mrq_conditions_version: version, mrq_accepted_version: version }]);
      if (mode === "modification") {
        expect(winner.id).toBe(id); expect(winner.plan).toBe("quarterly");
        expect((await first.agent.get(ownPath).expect(200)).body.pendingRequest).toEqual(winner);
      }
    } finally { await clearPending(); }
  });

  it("changes the plan and accepts the same plan again in a new month, preserving request identity and creation time", async () => {
    const original = (await post(await requestContext("initial")).expect(201)).body;
    const before = await db.snapshot(tables);
    try {
      vi.setSystemTime(new Date("2030-10-15T11:00:00Z"));
      const changedContext = await requestContext("initial", "quarterly");
      const changedBody = { ...changedContext.body, conditionsVersion: 1 };
      const changed = await patch(changedContext, original.id, changedBody).expect(200).expect("Cache-Control", "no-store");
      expect(changed.body).toEqual({ ...original, plan: "quarterly", conditionsVersion: 2, acceptedVersion: 2,
        acceptedAt: "2030-10-15T11:00:00.000Z", conditionsUpdatedAt: "2030-10-15T11:00:00.000Z",
        conditions: changedContext.body.acceptedConditions });
      const conflictBaseline = await db.snapshot(tables);
      problem(await patch(changedContext, original.id, changedBody).expect(409));
      problem(await patch(changedContext, original.id, { ...changedBody, conditionsVersion: 2,
        acceptedConditions: { ...changedBody.acceptedConditions, estimatedAmountEur: "1.00" } }).expect(409));
      expect(await db.snapshot(tables)).toEqual(conflictBaseline);

      vi.setSystemTime(new Date("2030-11-16T10:00:00Z"));
      const renewedContext = await requestContext("initial", "quarterly");
      expect((await renewedContext.agent.get(ownPath).expect(200)).body.pendingRequest)
        .toEqual({ ...changed.body, requiresAcceptance: true });
      const stored = await sessionRows();
      const accepted = await patch(renewedContext, original.id, { ...renewedContext.body, conditionsVersion: 2 }).expect(200);
      expect(accepted.body).toEqual({ ...changed.body, conditionsVersion: 3, acceptedVersion: 3,
        acceptedAt: "2030-11-16T10:00:00.000Z", conditionsUpdatedAt: "2030-11-16T10:00:00.000Z",
        conditions: { months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00", referenceDate: "2030-11-16",
          endDate: "2031-03-01", estimatedAmountEur: "31.50" }, requiresAcceptance: false });
      expect(await sessionRows()).toEqual(stored);
      const after = await db.snapshot(tables);
      expect(after.data.membership_requests.count).toBe(before.data.membership_requests.count);
      expect(after.data.membership_requests.rows.filter(row => row.mrq_id !== original.id))
        .toEqual(before.data.membership_requests.rows.filter(row => row.mrq_id !== original.id));
      delete before.data.membership_requests; delete after.data.membership_requests;
      expect(after).toEqual(before);
    } finally { await clearPending(); }
  });

  it("accepts recalculated renewal conditions after membership expiry without modifying its historical period", async () => {
    vi.setSystemTime(new Date("2029-12-15T10:00:00Z"));
    const original = (await post(await requestContext("expired")).expect(201)).body;
    const before = await db.snapshot(tables);
    try {
      expect(original.conditions).toMatchObject({ endDate: "2030-07-01", estimatedAmountEur: "48.00" });
      vi.setSystemTime(new Date("2030-01-16T10:00:00Z"));
      const context = await requestContext("expired");
      const state = (await context.agent.get(ownPath).expect(200)).body;
      expect(state.membership.active).toBe(false); expect(state.pendingRequest.requiresAcceptance).toBe(true);
      const response = await patch(context, original.id, { ...context.body, conditionsVersion: 1 }).expect(200);
      expect(response.body).toEqual({ ...original, conditionsVersion: 2, acceptedVersion: 2,
        acceptedAt: "2030-01-16T10:00:00.000Z", conditionsUpdatedAt: "2030-01-16T10:00:00.000Z",
        conditions: { months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00", referenceDate: "2030-01-16",
          endDate: "2030-08-01", estimatedAmountEur: "52.13" }, requiresAcceptance: false });
      const after = await db.snapshot(tables);
      expect(after.data.membership_requests.count).toBe(before.data.membership_requests.count);
      expect(after.data.membership_requests.rows.filter(row => row.mrq_id !== original.id))
        .toEqual(before.data.membership_requests.rows.filter(row => row.mrq_id !== original.id));
      delete before.data.membership_requests; delete after.data.membership_requests;
      expect(after).toEqual(before);
    } finally { await clearPending(); }
  });

  it("rejects foreign, missing and confirmed requests, invalid versions, identifiers, missing authentication and CSRF", async () => {
    const owner = await requestContext("initial"), other = await requestContext("active"), expired = await requestContext("expired");
    const created = (await post(owner).expect(201)).body;
    const { rows: [confirmed] } = await db.owner.query("SELECT mrq_id FROM public.membership_requests WHERE mrq_usr_id=$1 AND mrq_status='confirmed'", [users.get("expired")]);
    const anonymous = request.agent(app), token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const before = await db.snapshot(tables), stored = await sessionRows(), body = { ...owner.body, conditionsVersion: 1 };
    try {
      problem(await patch(other, created.id, { ...other.body, conditionsVersion: 1 }).expect(404));
      problem(await patch(owner, "9223372036854775806", body).expect(404));
      problem(await patch(expired, confirmed.mrq_id, { ...expired.body, conditionsVersion: 1 }).expect(409));
      for (const id of ["0", "%ZZ"]) problem(await patch(owner, id, body).expect(400));
      for (const invalid of [owner.body, { ...body, conditionsVersion: "1" }, { ...body, conditionsVersion: 0 }, { ...body, userId: users.get("active") }]) {
        problem(await patch(owner, created.id, invalid).expect(422));
      }
      problem(await patch(owner, created.id, body).query({ userId: users.get("active") }).expect(400));
      problem(await anonymous.patch(`${requestsPath}/${created.id}`).set("Origin", origin).set("X-CSRF-Token", token).send(body).expect(401));
      problem(await owner.agent.patch(`${requestsPath}/${created.id}`).set("Origin", origin).send(body).expect(403));
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("initial")]);
      try { problem(await patch(owner, created.id, body).expect(401)); }
      finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("initial")]); }
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
    } finally { await clearPending(); }
  });

  it("rolls back a real inserted request when the transaction fails before commit", async () => {
    const context = await requestContext("initial"), before = await db.snapshot(tables), stored = await sessionRows();
    const original = repository.insertMembershipRequest;
    vi.spyOn(repository, "insertMembershipRequest").mockImplementationOnce(async (...args) => {
      await original(...args); throw new Error("Controlled failure after inserting acceptance");
    });
    problem(await post(context).expect(500));
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("lists pending requests with exact applicant and personal membership representations without changing data", async () => {
    const contexts = new Map(), ids = new Map();
    try {
      for (const label of ["initial", "active", "expired"]) {
        const context = await requestContext(label); contexts.set(label, context);
        ids.set(label, (await post(context).expect(201)).body.id);
      }
      const initial = contexts.get("initial");
      await patch(initial, ids.get("initial"), { ...initial.body, conditionsVersion: 1 }).expect(200);
      // A stale acceptance stays persisted and must still appear in the administrative list.
      await db.owner.query(`UPDATE public.membership_requests SET mrq_requested_at='2030-09-15T08:00Z',
        mrq_accepted_at='2030-09-15T08:00Z',mrq_reference_date='2030-09-15' WHERE mrq_id=$1`, [ids.get("expired")]);
      const expected = [];
      for (const label of ["expired", "initial", "active"]) {
        const own = (await contexts.get(label).agent.get(ownPath).expect(200)).body;
        expected.push({ ...own.pendingRequest, applicant: { id: users.get(label), name: "Prueba", lastName: "Membresía", email: email(label) }, membership: own.membership });
      }
      expect(expected[0].requiresAcceptance).toBe(true);
      expect(expected[0].membership).toMatchObject({ active: false, currentPeriod: null });
      expect(expected[1]).toMatchObject({ membership: null, conditionsVersion: 2, acceptedVersion: 2, requiresAcceptance: false });
      expect(expected[1].conditionsUpdatedAt).not.toBeNull();
      expect(expected[2].membership).toMatchObject({ active: true, currentPeriod: periods[0], latestPeriod: periods[1] });
      const before = await db.snapshot(tables), stored = await sessionRows();
      const response = await contexts.get("expired").agent.get(adminPath).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ items: expected, pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      expect(response.headers["set-cookie"]).toBeUndefined();
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
    } finally { await clearPending(); }
  });

  it("paginates only pending requests in stable date/id order and rejects unsupported parameters", async () => {
    const ids = [];
    try {
      for (const label of ["initial", "active", "expired"]) ids.push((await post(await requestContext(label)).expect(201)).body.id);
      const admin = await login("expired"), before = await db.snapshot(tables), stored = await sessionRows();
      // All three timestamps coincide: BIGINT identifiers break ties across pages.
      const first = (await admin.get(adminPath + "?pageSize=2").expect(200)).body;
      expect(first.items.map(item => item.id)).toEqual(ids.slice(0, 2));
      expect(first.pagination).toEqual({ page: 1, pageSize: 2, hasNextPage: true });
      const last = (await admin.get(adminPath + "?page=2&pageSize=2").expect(200)).body;
      expect(last.items.map(item => item.id)).toEqual(ids.slice(2));
      expect(last.pagination).toEqual({ page: 2, pageSize: 2, hasNextPage: false });
      expect((await admin.get(adminPath + "?pageSize=100").expect(200)).body.items.map(item => item.id)).toEqual(ids);
      expect((await admin.get(adminPath + "?page=9007199254740991&pageSize=100").expect(200)).body)
        .toEqual({ items: [], pagination: { page: 9007199254740991, pageSize: 100, hasNextPage: false } });
      for (const query of ["page=0", "pageSize=101", "page=1&page=2", "status=pending", "page=1.5"]) {
        problem(await admin.get(adminPath + "?" + query).expect(400));
      }
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
      await clearPending();
      expect((await admin.get(adminPath).expect(200)).body).toEqual({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    } finally { await clearPending(); }
  });

  it("restricts the administrative list to a currently active general administrator without disclosing requests", async () => {
    const ordinary = await login("initial"), manager = await login("active"), admin = await login("expired");
    const before = await db.snapshot(tables), stored = await sessionRows();
    for (const [agent, status] of [[request(app), 401], [ordinary, 403], [manager, 403]]) {
      const response = await agent.get(adminPath).expect(status); problem(response);
      expect(response.body.items).toBeUndefined();
    }
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("expired")]);
      problem(await admin.get(adminPath).expect(401));
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=NULL WHERE usr_id=$1", [users.get("expired")]);
      problem(await admin.get(adminPath).expect(401));
    } finally {
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("expired")]);
    }
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it.each(["revoked session", "changed calendar"])("revalidates %s after a real user-row lock wait", async mode => {
    const context = await requestContext("initial"), before = await db.snapshot(tables);
    const waiting = Promise.withResolvers(), original = repository.lockMembershipUser;
    vi.spyOn(repository, "lockMembershipUser").mockImplementationOnce(async (client, ...args) => {
      waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return original(client, ...args);
    });
    await db.owner.query("BEGIN");
    let response;
    try {
      await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("initial")]);
      response = post(context).then(value => value);
      await waitForLock(await waiting.promise);
      if (mode === "revoked session") await db.owner.query("DELETE FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("initial")]);
      else vi.setSystemTime(new Date("2030-10-16T10:00:00Z"));
      await db.owner.query("COMMIT");
    } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
    problem(await response.then(value => { expect(value.status).toBe(mode === "revoked session" ? 401 : 409); return value; }));
    expect(await db.snapshot(tables)).toEqual(before);
    if (mode === "revoked session") expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("initial")])).rows).toEqual([]);
  });

  it.each(["initial", "active", "expired"])("confirms %s membership atomically with the correct period, allocation and single audit", async label => {
    try {
      const owner = await requestContext(label), pending = (await post(owner).expect(201)).body;
      const admin = await requestContext("expired");
      const accountId = (await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get(label)])).rows[0].cac_id;
      if (label === "active") {
        await creditsRepository.insertMembershipAllocation(db.owner, { accountId, periodId: periods[0].id,
          month: "2030-10-01", amount: 1200, balanceAfter: 1200, actorId: users.get("expired"), now: new Date() });
        await db.owner.query("UPDATE public.credit_accounts SET cac_balance=1200 WHERE cac_id=$1", [accountId]);
      }
      const previous = (await db.owner.query("SELECT * FROM public.membership_requests WHERE mrq_id=$1", [pending.id])).rows[0];
      const history = (await db.owner.query("SELECT * FROM public.membership_periods WHERE mpe_id=ANY($1::bigint[]) ORDER BY mpe_id", [periods.map(period => period.id)])).rows;
      const stored = await sessionRows(); vi.setSystemTime(new Date("2030-10-16T10:00:00Z"));
      const response = await confirm(admin, pending.id).expect(200).expect("Cache-Control", "no-store"), result = response.body;
      expect(result).toEqual({ requestId: pending.id, membershipId: expect.stringMatching(/^[1-9]\d*$/u), periodId: expect.stringMatching(/^[1-9]\d*$/u),
        plan: "semiannual", startDate: label === "active" ? "2031-02-01" : "2030-10-16",
        endDate: label === "active" ? "2031-08-01" : "2031-04-01", confirmedAmountEur: label === "active" ? "48.00" : "44.13",
        creditsAssigned: label === "active" ? 0 : 619 });
      expect(response.headers["set-cookie"]).toBeUndefined(); expect(await sessionRows()).toEqual(stored);
      const membershipRows = (await db.owner.query("SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=$1", [users.get(label)])).rows;
      expect(membershipRows).toEqual([{ mbr_id: result.membershipId }]);
      if (label !== "initial") expect(result.membershipId).toBe(memberships[label === "active" ? 0 : 1]);
      expect((await db.owner.query("SELECT * FROM public.membership_requests WHERE mrq_id=$1", [pending.id])).rows)
        .toEqual([{ ...previous, mrq_status: "confirmed", mrq_confirmed_at: new Date(), mrq_usr_confirmed_by_id: users.get("expired"), mrq_confirmed_amount_eur: result.confirmedAmountEur }]);
      expect((await db.owner.query("SELECT mpe_mbr_id,mpe_mrq_id,mpe_plan,to_char(mpe_start_date,'YYYY-MM-DD') AS start,to_char(mpe_end_date,'YYYY-MM-DD') AS finish FROM public.membership_periods WHERE mpe_id=$1", [result.periodId])).rows)
        .toEqual([{ mpe_mbr_id: result.membershipId, mpe_mrq_id: pending.id, mpe_plan: "semiannual", start: result.startDate, finish: result.endDate }]);
      expect((await db.owner.query("SELECT * FROM public.membership_periods WHERE mpe_id=ANY($1::bigint[]) ORDER BY mpe_id", [periods.map(period => period.id)])).rows).toEqual(history);
      const movements = (await db.owner.query("SELECT *,to_char(cmv_allocation_month,'YYYY-MM-DD') AS month FROM public.credit_movements WHERE cmv_cac_id=$1", [accountId])).rows;
      expect(movements).toHaveLength(1);
      expect(movements[0]).toMatchObject({ cmv_amount: label === "active" ? 1200 : 619, cmv_balance_after: label === "active" ? 1200 : 619,
        cmv_operation_type: "membership_allocation", cmv_direction: "credit", cmv_origin: "human", cmv_usr_responsible_id: users.get("expired"),
        cmv_mpe_id: label === "active" ? periods[0].id : result.periodId, cmv_rsv_id: null, cmv_transfer_operation_id: null, month: "2030-10-01" });
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$1", [accountId])).rows[0].cac_balance).toBe(label === "active" ? 1200 : 619);
      expect((await db.owner.query("SELECT * FROM public.operation_records WHERE orc_mbr_id=$1", [result.membershipId])).rows)
        .toEqual([expect.objectContaining({ orc_operation_type: "confirm_membership", orc_origin: "human", orc_usr_responsible_id: users.get("expired"),
          orc_mbr_id: result.membershipId, orc_usr_id: null, orc_cmv_id: null, orc_new_values: { periodId: result.periodId } })]);
      const beforeRetry = await db.snapshot(tables); problem(await confirm(admin, pending.id).expect(409));
      expect(await db.snapshot(tables)).toEqual(beforeRetry);
    } finally { await clearConfirmations(); }
  });

  it("confirms the documented 15/10/2026 acceptance on 16/10/2026 for 44.13 and 01/04/2027", async () => {
    try {
      const pending = (await post(await requestContext("initial")).expect(201)).body, admin = await requestContext("expired");
      await db.owner.query(`UPDATE public.membership_requests SET mrq_requested_at='2026-10-15T10:00Z',mrq_accepted_at='2026-10-15T10:00Z',
        mrq_reference_date='2026-10-15',mrq_end_date='2027-04-01' WHERE mrq_id=$1`, [pending.id]);
      // Align the fixture's logical session lifetime with simulated 2026; retain the future physical
      // expiry because connect-pg-simple also compares it with the real PostgreSQL clock.
      const accepted = new Date("2026-10-15T10:00Z").getTime();
      await db.owner.query(`UPDATE public.http_sessions SET sess=(sess::jsonb || jsonb_build_object(
        'createdAt',$2::bigint,'authenticatedAt',$2::bigint,'lastActivityAt',$2::bigint))::json
        WHERE sess->'user'->>'id'=$1`, [users.get("expired"), accepted]);
      vi.setSystemTime(new Date("2026-10-16T10:00Z"));
      expect((await confirm(admin, pending.id).expect(200)).body).toMatchObject({ startDate: "2026-10-16", endDate: "2027-04-01", confirmedAmountEur: "44.13", creditsAssigned: 619 });
      expect((await db.owner.query("SELECT mrq_estimated_amount_eur FROM public.membership_requests WHERE mrq_id=$1", [pending.id])).rows[0].mrq_estimated_amount_eur).toBe("44.39");
    } finally { await clearConfirmations(); }
  });

  it.each(["credits", "audit"])("rolls back all real effects when %s fails after insertion", async fault => {
    try {
      const pending = (await post(await requestContext("initial")).expect(201)).body, admin = await requestContext("expired");
      const before = await db.snapshot(tables), stored = await sessionRows();
      const repository = fault === "credits" ? creditsRepository : auditRepository;
      const method = fault === "credits" ? "insertMembershipAllocation" : "insertMembershipOperation", original = repository[method];
      vi.spyOn(repository, method).mockImplementationOnce(async (...args) => { await original(...args); throw new Error("Controlled failure after insertion"); });
      problem(await confirm(admin, pending.id).expect(500));
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
    } finally { await clearConfirmations(); }
  });

  it("rejects invalid confirmation input, obsolete versions, inactive applicants, missing authentication and insufficient roles", async () => {
    try {
      const owner = await requestContext("initial"), pending = (await post(owner).expect(201)).body;
      const admin = await requestContext("expired"), manager = await requestContext("active");
      const anonymous = request.agent(app), token = (await anonymous.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
      const before = await db.snapshot(tables), stored = await sessionRows();
      problem(await confirm({ agent: anonymous, token }, pending.id).expect(401));
      problem(await confirm(owner, pending.id).expect(403)); problem(await confirm(manager, pending.id).expect(403));
      problem(await admin.agent.post(`${adminPath}/${pending.id}/confirm`).set("Origin", origin).send({ conditionsVersion: 1 }).expect(403));
      for (const body of [{}, { conditionsVersion: "1" }, { conditionsVersion: 0 }, { conditionsVersion: 1, plan: "annual" }]) {
        problem(await admin.agent.post(`${adminPath}/${pending.id}/confirm`).set("Origin", origin).set("X-CSRF-Token", admin.token).send(body).expect(422));
      }
      problem(await confirm(admin, "0").expect(400)); problem(await confirm(admin, "9223372036854775807").expect(404));
      problem(await confirm(admin, pending.id, 2).expect(409));
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("initial")]);
      try { problem(await confirm(admin, pending.id).expect(409)); }
      finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("initial")]); }
      expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
      vi.setSystemTime(new Date("2030-11-01T10:00Z")); const freshAdmin = await requestContext("expired");
      problem(await confirm(freshAdmin, pending.id).expect(409)); expect(await db.snapshot(tables)).toEqual(before);
    } finally { await clearConfirmations(); }
  });

  it("authorizes the technical route before processing, without relying on user sessions or CSRF", async () => {
    const before = await db.snapshot(tables), stored = await sessionRows();
    const discovery = vi.spyOn(creditsRepository, "listMembershipAllocationMonths");
    for (const authorization of [null, "Bearer wrong", `Basic ${cronSecret}`, `Bearer ${cronSecret}wrong`]) {
      const call = request(app).get(cronPath).set("Cookie", "caferacer.sid=invalid");
      if (authorization) call.set("Authorization", authorization);
      const response = await call.expect(401); problem(response);
      expect(JSON.stringify(response.body)).not.toContain(cronSecret);
    }
    try {
      for (const secret of [undefined, ""]) {
        if (secret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = secret;
        const response = await cron().expect(503); problem(response);
        expect(response.body.detail).toBe("El servicio no está disponible temporalmente.");
      }
    } finally { process.env.CRON_SECRET = cronSecret; }
    await request(app).head(cronPath).set("Authorization", `Bearer ${cronSecret}`).expect(404);
    expect(discovery).not.toHaveBeenCalled();
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("returns empty 204 without creating a session when no confirmed months are eligible", async () => {
    vi.setSystemTime(new Date("2028-10-01T10:00Z"));
    const before = await db.snapshot(tables), stored = await sessionRows();
    const response = await cron().set("Cookie", "caferacer.sid=invalid").expect(204).expect("Cache-Control", "no-store");
    expect(response.text).toBe(""); expect(response.headers["content-type"]).toBeUndefined();
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await db.snapshot(tables)).toEqual(before); expect(await sessionRows()).toEqual(stored);
  });

  it("processes current and historical months of active and expired memberships without future or repeated credits", async () => {
    try {
      const stored = await sessionRows();
      await cron().expect(204).expect("Cache-Control", "no-store");
      const rows = (await db.owner.query(`SELECT account.cac_usr_id,cmv_amount,cmv_balance_after,cmv_origin,cmv_usr_responsible_id,cmv_mpe_id,
        to_char(cmv_allocation_month,'YYYY-MM-DD') AS month FROM public.credit_movements
        JOIN public.credit_accounts account ON account.cac_id=cmv_cac_id ORDER BY account.cac_usr_id,cmv_allocation_month`)).rows;
      expect(rows).toEqual([
        ...["2030-08-01", "2030-09-01", "2030-10-01"].map((month, index) => ({ cac_usr_id: users.get("active"), cmv_mpe_id: periods[0].id, month, cmv_balance_after: (index + 1) * 1200 })),
        ...["2029-10-01", "2029-11-01", "2029-12-01"].map((month, index) => ({ cac_usr_id: users.get("expired"), cmv_mpe_id: periods[2].id, month, cmv_balance_after: (index + 1) * 1200 })),
      ].map(row => ({ ...row, cmv_amount: 1200, cmv_origin: "system", cmv_usr_responsible_id: null })));
      const settled = await db.snapshot(tables);
      await cron().expect(204); expect(await db.snapshot(tables)).toEqual(settled);
      expect(await sessionRows()).toEqual(stored);
    } finally { await clearConfirmations(); }
  });

  it("completes two overlapping HTTP runs with exactly one allocation per covered month", async () => {
    try {
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const original = creditsRepository.lockPersonalCreditAccount; let calls = 0;
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementation(async (client, ...args) => {
        const index = calls++;
        if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        const account = await original(client, ...args);
        if (index === 0) { held.resolve(); await release.promise; }
        return account;
      });
      const one = cron().then(response => response); let two;
      try { await held.promise; two = cron().then(response => response); await waitForLock(await waiting.promise); }
      finally { release.resolve(); }
      expect((await Promise.all([one, two])).map(response => response.status)).toEqual([204, 204]);
      expect((await db.owner.query("SELECT cmv_cac_id,cmv_allocation_month,count(*)::int AS n,sum(cmv_amount)::int AS amount FROM public.credit_movements GROUP BY cmv_cac_id,cmv_allocation_month")).rows)
        .toEqual(Array.from({ length: 6 }, () => expect.objectContaining({ n: 1, amount: 1200 })));
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) ORDER BY cac_usr_id", [[users.get("active"), users.get("expired")]])).rows)
        .toEqual([{ cac_balance: 3600 }, { cac_balance: 3600 }]);
    } finally { await clearConfirmations(); }
  });

  it("reports a partial run failure safely and recovers only the remaining assignments on the next HTTP run", async () => {
    try {
      const original = creditsRepository.insertMembershipAllocation; let calls = 0;
      const failure = vi.spyOn(creditsRepository, "insertMembershipAllocation").mockImplementation(async (...args) => {
        await original(...args);
        if (++calls === 2) throw new Error(`${cronSecret} ${email("active")} controlled interruption`);
      });
      const response = await cron().expect(500); problem(response);
      expect(response.body.detail).toBe("No se ha podido completar la solicitud.");
      expect(JSON.stringify(response.body)).not.toMatch(new RegExp(`${cronSecret}|${marker}`));
      const saved = (await db.owner.query("SELECT cmv_id,cmv_amount,cmv_balance_after FROM public.credit_movements")).rows;
      expect(saved).toEqual([{ cmv_id: expect.any(String), cmv_amount: 1200, cmv_balance_after: 1200 }]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("active")])).rows[0].cac_balance).toBe(1200);
      failure.mockRestore();
      await cron().expect(204);
      expect((await db.owner.query("SELECT cmv_id,cmv_amount,cmv_balance_after FROM public.credit_movements WHERE cmv_id=$1", [saved[0].cmv_id])).rows).toEqual(saved);
      expect((await db.owner.query("SELECT count(*)::int AS n,sum(cmv_amount)::int AS amount FROM public.credit_movements")).rows[0]).toEqual({ n: 6, amount: 7200 });
      const settled = await db.snapshot(tables); await cron().expect(204); expect(await db.snapshot(tables)).toEqual(settled);
    } finally { await clearConfirmations(); }
  });

  it.each([
    ["active", "2030-10-01", 0],
    ["expired", "2029-12-01", 2],
  ])("allocates %s confirmed coverage for %s, preserving origin, references and repeat safety", async (label, month, periodIndex) => {
    try {
      const stored = await sessionRows();
      expect(await allocate(users.get(label), month)).toBe(1200);
      const rows = (await db.owner.query(`SELECT cmv_amount,cmv_balance_after,cmv_origin,cmv_usr_responsible_id,cmv_mpe_id,
        to_char(cmv_allocation_month,'YYYY-MM-DD') AS month,cmv_occurred_at FROM public.credit_movements`)).rows;
      expect(rows).toEqual([{ cmv_amount: 1200, cmv_balance_after: 1200, cmv_origin: "system", cmv_usr_responsible_id: null,
        cmv_mpe_id: periods[periodIndex].id, month, cmv_occurred_at: new Date() }]);
      const beforeRepeat = await db.snapshot(tables);
      expect(await allocate(users.get(label), month)).toBe(0);
      expect(await db.snapshot(tables)).toEqual(beforeRepeat); expect(await sessionRows()).toEqual(stored);
    } finally { await clearConfirmations(); }
  });

  it("does not allocate without coverage and rejects malformed or future months without effects", async () => {
    const before = await db.snapshot(tables);
    expect(await allocate(users.get("initial"), "2030-10-01")).toBe(0);
    expect(await allocate(users.get("active"), "2030-07-01")).toBe(0);
    for (const month of ["2030-11-01", "2030-13-01", "2030-10-02", "2030-10", null]) {
      await expect(allocate(users.get("active"), month)).rejects.toThrow(RangeError);
    }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("recognizes newly confirmed coverage while retaining the expired history and deterministic period reference", async () => {
    try {
      expect(await allocate(users.get("expired"), "2030-10-01")).toBe(0);
      vi.setSystemTime(new Date("2030-10-16T10:00Z"));
      const { rows: [pending] } = await db.owner.query(`INSERT INTO public.membership_requests
        (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
         mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,
         mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_estimated_amount_eur,mrq_confirmed_amount_eur)
        VALUES ($1,'monthly','confirmed',$2,$2,$1,1,1,$2,'2030-10-16','2030-12-01',1,10,10,15.16,15.16) RETURNING mrq_id`, [users.get("expired"), new Date()]);
      const { rows: [period] } = await db.owner.query(`INSERT INTO public.membership_periods
        (mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date)
        VALUES ($1,$2,'monthly','2030-10-16','2030-12-01') RETURNING mpe_id`, [memberships[1], pending.mrq_id]);
      expect(await allocate(users.get("expired"), "2030-10-01")).toBe(619);
      expect(await allocate(users.get("expired"), "2030-10-01")).toBe(0);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after,cmv_mpe_id FROM public.credit_movements")).rows)
        .toEqual([{ cmv_amount: 619, cmv_balance_after: 619, cmv_mpe_id: period.mpe_id }]);
      expect((await db.owner.query("SELECT mpe_id FROM public.membership_periods WHERE mpe_id=$1", [periods[2].id])).rows).toHaveLength(1);
    } finally { await clearConfirmations(); }
  });

  it("serializes overlapping automatic allocations with a single positive difference", async () => {
    try {
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const original = creditsRepository.lockPersonalCreditAccount; let calls = 0;
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementation(async (client, ...args) => {
        const index = calls++;
        if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        const account = await original(client, ...args);
        if (index === 0) { held.resolve(); await release.promise; }
        return account;
      });
      const one = allocate(users.get("active"), "2030-10-01"); let two;
      try { await held.promise; two = allocate(users.get("active"), "2030-10-01"); await waitForLock(await waiting.promise); }
      finally { release.resolve(); }
      expect(await Promise.all([one, two])).toEqual([1200, 0]);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after FROM public.credit_movements")).rows)
        .toEqual([{ cmv_amount: 1200, cmv_balance_after: 1200 }]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("active")])).rows[0].cac_balance).toBe(1200);
    } finally { await clearConfirmations(); }
  });

  it("rereads the Madrid date and committed monthly accumulation after waiting for the account", async () => {
    try {
      vi.setSystemTime(new Date("2030-10-31T22:59:59Z"));
      const accountId = (await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("active")])).rows[0].cac_id;
      const waiting = Promise.withResolvers(), original = creditsRepository.lockPersonalCreditAccount;
      const coverage = vi.spyOn(repository, "listConfirmedPeriods"), totals = vi.spyOn(creditsRepository, "sumMembershipAllocations");
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementationOnce(async (client, ...args) => {
        waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return original(client, ...args);
      });
      await db.owner.query("BEGIN"); let allocation;
      try {
        await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_id=$1 FOR NO KEY UPDATE", [accountId]);
        allocation = allocate(users.get("active"), "2030-11-01"); await waitForLock(await waiting.promise);
        expect(coverage).not.toHaveBeenCalled(); expect(totals).not.toHaveBeenCalled();
        vi.setSystemTime(new Date("2030-10-31T23:00:00Z"));
        await creditsRepository.insertMembershipAllocation(db.owner, { accountId, periodId: periods[1].id,
          month: "2030-11-01", amount: 500, balanceAfter: 500, now: new Date() });
        await db.owner.query("UPDATE public.credit_accounts SET cac_balance=500 WHERE cac_id=$1", [accountId]);
        await db.owner.query("COMMIT");
      } catch (error) { await db.owner.query("ROLLBACK"); if (allocation) await allocation; throw error; }
      expect(await allocation).toBe(700);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after,cmv_origin,cmv_usr_responsible_id FROM public.credit_movements ORDER BY cmv_id")).rows)
        .toEqual([500, 700].map((amount, index) => ({ cmv_amount: amount, cmv_balance_after: index ? 1200 : 500, cmv_origin: "system", cmv_usr_responsible_id: null })));
    } finally { await clearConfirmations(); }
  });

  it("rolls back balance and a real inserted automatic movement when the allocation fails", async () => {
    const before = await db.snapshot(tables), original = creditsRepository.insertMembershipAllocation;
    vi.spyOn(creditsRepository, "insertMembershipAllocation").mockImplementationOnce(async (...args) => { await original(...args); throw new Error("Controlled allocation failure"); });
    await expect(allocate(users.get("active"), "2030-10-01")).rejects.toThrow("Controlled allocation failure");
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("coordinates an automatic allocation and an administrative confirmation through the same account", async () => {
    try {
      const pending = (await post(await requestContext("active")).expect(201)).body, admin = await requestContext("expired");
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const original = creditsRepository.lockPersonalCreditAccount; let calls = 0;
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementation(async (client, ...args) => {
        const index = calls++;
        if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        const account = await original(client, ...args);
        if (index === 0) { held.resolve(); await release.promise; }
        return account;
      });
      const automatic = allocate(users.get("active"), "2030-10-01"); let confirmation;
      try { await held.promise; confirmation = confirm(admin, pending.id).then(response => response); await waitForLock(await waiting.promise); }
      finally { release.resolve(); }
      expect(await automatic).toBe(1200);
      const result = await confirmation; expect(result.status).toBe(200); expect(result.body.creditsAssigned).toBe(0);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after,cmv_origin,cmv_mpe_id FROM public.credit_movements")).rows)
        .toEqual([{ cmv_amount: 1200, cmv_balance_after: 1200, cmv_origin: "system", cmv_mpe_id: periods[0].id }]);
      expect((await db.owner.query("SELECT orc_operation_type FROM public.operation_records WHERE orc_mbr_id=$1", [result.body.membershipId])).rows)
        .toEqual([{ orc_operation_type: "confirm_membership" }]);
    } finally { await clearConfirmations(); }
  });

  it("coordinates a promotional transfer with automatic membership allocation on the same personal account", async () => {
    let establishmentId, accountId;
    try {
      establishmentId = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active) VALUES ($1,'Fixture',false) RETURNING est_id", [marker + " transfer"])).rows[0].est_id;
      accountId = (await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id) VALUES ($1) RETURNING cac_id", [establishmentId])).rows[0].cac_id;
      await db.owner.query("UPDATE public.users SET usr_est_managed_id=$1 WHERE usr_id=$2", [establishmentId, users.get("active")]);
      const manager = await requestContext("active"), admin = await requestContext("expired");
      await admin.agent.post(`/api/v1/admin/establishments/${establishmentId}/credits/increases`).set("Origin", origin).set("X-CSRF-Token", admin.token)
        .send({ amount: 100, reasonType: "promotion", comment: "Dotación controlada." }).expect(201);
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const lock = creditsRepository.lockPersonalCreditAccount, lockTransfer = creditsRepository.lockTransferAccounts;
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementationOnce(async (...args) => {
        const account = await lock(...args); held.resolve(); await release.promise; return account;
      });
      vi.spyOn(creditsRepository, "lockTransferAccounts").mockImplementationOnce(async (...args) => {
        waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lockTransfer(...args);
      });
      const automatic = allocate(users.get("active"), "2030-10-01"); let transfer;
      try {
        await held.promise;
        transfer = manager.agent.post(`/api/v1/establishments/${establishmentId}/credits/transfers`)
          .set("Origin", origin).set("X-CSRF-Token", manager.token)
          .send({ transferOperationId: randomUUID(), recipientId: users.get("active"), amount: 30, concept: "Recompensa controlada." }).then(response => response);
        await waitForLock(await waiting.promise);
      } finally { release.resolve(); }
      expect(await automatic).toBe(1200); expect((await transfer).status).toBe(201);
      expect(await allocate(users.get("active"), "2030-10-01")).toBe(0);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("active")])).rows[0].cac_balance).toBe(1230);
      expect((await db.owner.query("SELECT sum(cmv_amount)::int AS n FROM public.credit_movements WHERE cmv_operation_type='membership_allocation'")).rows[0].n).toBe(1200);
    } finally {
      await db.owner.query("UPDATE public.users SET usr_est_managed_id=NULL WHERE usr_id=$1", [users.get("active")]);
      if (accountId) {
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_cmv_id IN (SELECT cmv_id FROM public.credit_movements WHERE cmv_cac_id=$1)", [accountId]);
        await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=$1", [accountId]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=$1", [accountId]);
      }
      if (establishmentId) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [establishmentId]);
      await clearConfirmations();
    }
  });

  it("coordinates a real automatic allocation and administrative reduction without changing membership allocation totals", async () => {
    try {
      const admin = await requestContext("expired");
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const original = creditsRepository.lockPersonalCreditAccount;
      let calls = 0;
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementation(async (...args) => {
        const index = calls++;
        if (index === 1) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        const account = await original(...args);
        if (index === 0) { held.resolve(); await release.promise; }
        return account;
      });
      const automatic = allocate(users.get("active"), "2030-10-01"); let reduction;
      try {
        await held.promise;
        reduction = admin.agent.post(`/api/v1/admin/users/${users.get("active")}/credits/decreases`)
          .set("Origin", origin).set("X-CSRF-Token", admin.token)
          .send({ amount: 200, reasonType: "correction", comment: "Corrección controlada." }).then(response => response);
        await waitForLock(await waiting.promise);
      } finally { release.resolve(); }
      expect(await automatic).toBe(1200);
      expect((await reduction).status).toBe(201); expect((await reduction).body.balanceAfter).toBe(1000);
      expect(await allocate(users.get("active"), "2030-10-01")).toBe(0);
      expect((await db.owner.query("SELECT cmv_operation_type,cmv_amount,cmv_balance_after,cmv_origin,cmv_usr_responsible_id FROM public.credit_movements ORDER BY cmv_id")).rows)
        .toEqual([{ cmv_operation_type: "membership_allocation", cmv_amount: 1200, cmv_balance_after: 1200, cmv_origin: "system", cmv_usr_responsible_id: null },
          { cmv_operation_type: "admin_decrease", cmv_amount: 200, cmv_balance_after: 1000, cmv_origin: "human", cmv_usr_responsible_id: users.get("expired") }]);
    } finally {
      await db.owner.query(`DELETE FROM public.operation_records WHERE orc_cmv_id IN
        (SELECT cmv_id FROM public.credit_movements WHERE cmv_cac_id IN
          (SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])))`, [[...users.values()]]);
      await clearConfirmations();
    }
  });

  it("serializes two real overlapping confirmations with exactly one period, allocation and audit", async () => {
    try {
      const pending = (await post(await requestContext("initial")).expect(201)).body;
      const first = await requestContext("expired"), second = await requestContext("expired");
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const original = repository.lockConfirmationUsers; let calls = 0;
      vi.spyOn(repository, "lockConfirmationUsers").mockImplementation(async (client, ...args) => {
        const index = calls++;
        if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        const rows = await original(client, ...args);
        if (index === 0) { held.resolve(); await release.promise; }
        return rows;
      });
      const one = confirm(first, pending.id).then(response => response); let two;
      try { await held.promise; two = confirm(second, pending.id).then(response => response); await waitForLock(await waiting.promise); }
      finally { release.resolve(); }
      const responses = await Promise.all([one, two]);
      expect(responses.map(response => response.status).sort()).toEqual([200, 409]);
      const result = responses.find(response => response.status === 200).body;
      problem(responses.find(response => response.status === 409));
      expect((await db.owner.query("SELECT mpe_id FROM public.membership_periods WHERE mpe_mrq_id=$1", [pending.id])).rows).toEqual([{ mpe_id: result.periodId }]);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after FROM public.credit_movements WHERE cmv_mpe_id=$1", [result.periodId])).rows)
        .toEqual([{ cmv_amount: 658, cmv_balance_after: 658 }]);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_mbr_id=$1", [result.membershipId])).rows[0].n).toBe(1);
    } finally { await clearConfirmations(); }
  });

  it.each(["patch", "confirmation"])("revalidates state and version after a concurrent %s wins the applicant lock", async winner => {
    try {
      const pending = (await post(await requestContext("initial")).expect(201)).body;
      const owner = await requestContext("initial", "quarterly"), admin = await requestContext("expired");
      const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
      const firstMethod = winner === "patch" ? "lockMembershipUser" : "lockConfirmationUsers";
      const secondMethod = winner === "patch" ? "lockConfirmationUsers" : "lockMembershipUser";
      const firstLock = repository[firstMethod], secondLock = repository[secondMethod];
      vi.spyOn(repository, firstMethod).mockImplementationOnce(async (client, ...args) => {
        const row = await firstLock(client, ...args); held.resolve(); await release.promise; return row;
      });
      vi.spyOn(repository, secondMethod).mockImplementationOnce(async (client, ...args) => {
        waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return secondLock(client, ...args);
      });
      const modify = () => patch(owner, pending.id, { ...owner.body, conditionsVersion: 1 });
      const accept = () => confirm(admin, pending.id);
      const one = (winner === "patch" ? modify() : accept()).then(response => response); let two;
      try { await held.promise; two = (winner === "patch" ? accept() : modify()).then(response => response); await waitForLock(await waiting.promise); }
      finally { release.resolve(); }
      const [success, conflict] = await Promise.all([one, two]); expect(success.status).toBe(200); expect(conflict.status).toBe(409); problem(conflict);
      expect((await db.owner.query("SELECT mrq_status,mrq_plan,mrq_conditions_version FROM public.membership_requests WHERE mrq_id=$1", [pending.id])).rows[0])
        .toEqual(winner === "patch" ? { mrq_status: "pending", mrq_plan: "quarterly", mrq_conditions_version: 2 }
          : { mrq_status: "confirmed", mrq_plan: "semiannual", mrq_conditions_version: 1 });
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.membership_periods WHERE mpe_mrq_id=$1", [pending.id])).rows[0].n).toBe(winner === "patch" ? 0 : 1);
    } finally { await clearConfirmations(); }
  });

  it("waits for the account before reading coverage or allocations and rereads a concurrent committed balance and allocation", async () => {
    try {
      const pending = (await post(await requestContext("active")).expect(201)).body, admin = await requestContext("expired");
      const accountId = (await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("active")])).rows[0].cac_id;
      const waiting = Promise.withResolvers(), original = creditsRepository.lockPersonalCreditAccount;
      const coverage = vi.spyOn(repository, "listConfirmedPeriods"), totals = vi.spyOn(creditsRepository, "sumMembershipAllocations");
      vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementationOnce(async (client, ...args) => {
        waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return original(client, ...args);
      });
      await db.owner.query("BEGIN"); let response;
      try {
        await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_id=$1 FOR NO KEY UPDATE", [accountId]);
        response = confirm(admin, pending.id).then(value => value); await waitForLock(await waiting.promise);
        expect(coverage).not.toHaveBeenCalled(); expect(totals).not.toHaveBeenCalled();
        // This FK to the responsible administrator must remain compatible with the user root locks.
        await creditsRepository.insertMembershipAllocation(db.owner, { accountId, periodId: periods[0].id, month: "2030-10-01",
          amount: 500, balanceAfter: 500, actorId: users.get("expired"), now: new Date() });
        await db.owner.query("UPDATE public.credit_accounts SET cac_balance=500 WHERE cac_id=$1", [accountId]);
        await db.owner.query("COMMIT");
      } catch (error) { await db.owner.query("ROLLBACK"); if (response) await response; throw error; }
      const result = await response; expect(result.status).toBe(200); expect(result.body.creditsAssigned).toBe(700);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$1", [accountId])).rows[0].cac_balance).toBe(1200);
      expect((await db.owner.query("SELECT cmv_amount,cmv_balance_after,cmv_mpe_id FROM public.credit_movements WHERE cmv_cac_id=$1 ORDER BY cmv_id", [accountId])).rows)
        .toEqual([{ cmv_amount: 500, cmv_balance_after: 500, cmv_mpe_id: periods[0].id }, { cmv_amount: 700, cmv_balance_after: 1200, cmv_mpe_id: periods[0].id }]);
      expect(await creditsRepository.sumMembershipAllocations(db.owner, accountId, "2030-10-01")).toBe("1200");
    } finally { await clearConfirmations(); }
  });

  it.each(["session revocation", "role change"])("revalidates the administrator after %s during a real user lock wait", async change => {
    try {
      const pending = (await post(await requestContext("initial")).expect(201)).body, admin = await requestContext("expired");
      const before = await db.snapshot(tables), waiting = Promise.withResolvers(), original = repository.lockConfirmationUsers;
      vi.spyOn(repository, "lockConfirmationUsers").mockImplementationOnce(async (client, ...args) => {
        waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return original(client, ...args);
      });
      await db.owner.query("BEGIN"); let response;
      try {
        await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR NO KEY UPDATE", [users.get("initial")]);
        response = confirm(admin, pending.id).then(value => value); await waitForLock(await waiting.promise);
        if (change === "session revocation") await db.owner.query("DELETE FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("expired")]);
        else await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL WHERE usr_id=$1", [users.get("expired")]);
        await db.owner.query("COMMIT");
      } catch (error) { await db.owner.query("ROLLBACK"); if (response) await response; throw error; }
      problem(await response.then(value => { expect(value.status).toBe(401); return value; }));
      if (change === "session revocation") expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("expired")])).rows).toEqual([]);
      else await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("expired")]);
      expect(await db.snapshot(tables)).toEqual(before);
    } finally {
      await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("expired")]);
      await clearConfirmations();
    }
  });
});
