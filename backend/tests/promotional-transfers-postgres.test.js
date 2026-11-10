import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";
import * as creditsRepository from "../src/modules/credits/credits.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R04F05 / API-131–135 promotional transfers with isolated PostgreSQL", () => {
  let db, restore, pool, store, app;
  const users = new Map(), establishments = [], accounts = [], sessions = new Set();
  const marker = "transfer-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia de transferencias 🔑";
  const email = label => `${marker}-${label}@example.test`;
  const base = (id = establishments[0]) => `/api/v1/establishments/${id}/credits`;
  const data = (recipientId = users.get("recipient")) => ({ transferOperationId: randomUUID(), recipientId, amount: 150, concept: "Recompensa controlada." });
  const post = (context, body, id = establishments[0]) => context.agent.post(base(id) + "/transfers")
    .set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send(JSON.stringify(body));
  const lookup = (context, value, id = establishments[0]) => context.agent.get(base(id) + "/recipients").query({ email: value });
  const tables = ["users", "credit_accounts", "credit_movements", "operation_records"];
  async function login(label = "manager") {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token).send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  async function fund(admin, id = establishments[0], amount = 1000) {
    await admin.agent.post(`/api/v1/admin/establishments/${id}/credits/increases`).set("Origin", origin).set("X-CSRF-Token", admin.token)
      .send({ amount, reasonType: "promotion", comment: "Dotación de prueba." }).expect(201);
  }
  const balance = async (userId, establishmentId) => (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1 OR cac_est_id=$2", [userId, establishmentId])).rows[0].cac_balance;
  function problem(response) {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
  }
  async function clear() {
    await db.owner.query(`DELETE FROM public.operation_records WHERE orc_cmv_id IN
      (SELECT cmv_id FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[]))`, [accounts]);
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=0 WHERE cac_id=ANY($1::bigint[])", [accounts]);
    await db.clearRequestLimits({ emails: [...users.keys()].map(email), actorIds: [...users.values()] });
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
    ({ pool } = await import("../src/db/pool.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    app = createApp({ sessionStore: store, sessionPool: pool,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    const hash = await hashPassword(password);
    for (const label of ["manager", "otherManager", "recipient", "otherRecipient", "administrator"]) {
      const id = await usersRepository.insertUser(db.owner, { name: "Prueba", lastName: "Transferencia", phone: "+34 000", email: email(label) }, hash);
      users.set(label, id); await creditsRepository.insertUserCreditAccount(db.owner, id);
    }
    for (const label of ["manager", "otherManager"]) {
      const id = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,37,-5) RETURNING est_id", [marker + label])).rows[0].est_id;
      establishments.push(id); await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id) VALUES ($1)", [id]);
      await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [id, users.get(label)]);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("administrator")]);
    accounts.push(...(await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[])", [[...users.values()], establishments])).rows.map(row => row.cac_id));
  });
  beforeEach(async () => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => { sessions.add(id); return insert(client, id, value); });
    await clear();
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK"); await clear();
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=ANY($2::bigint[])", [[...users.values()], establishments]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [establishments]);
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("finds only an exact normalized email, returns minimal identity, and keeps business data and sessions unchanged", async () => {
    const manager = await login(), before = await db.snapshot(tables), stored = (await db.owner.query("SELECT * FROM public.http_sessions ORDER BY sid")).rows;
    const result = await lookup(manager, " " + email("recipient").toUpperCase() + " ").expect(200).expect("Cache-Control", "no-store");
    expect(result.body).toEqual({ id: users.get("recipient"), name: "Prueba", lastName: "Transferencia" });
    problem(await lookup(manager, "absent@example.test").expect(404));
    for (const query of ["", "?email=partial", "?email=" + encodeURIComponent(email("recipient")) + "&email=other@example.test", "?email=x@example.test&page=1"]) {
      problem(await manager.agent.get(base() + "/recipients" + query).expect(400));
    }
    expect(await db.snapshot(tables)).toEqual(before);
    expect((await db.owner.query("SELECT * FROM public.http_sessions ORDER BY sid")).rows).toEqual(stored);
  });

  it("limits successful and failed lookups across sessions of the same manager, without consuming login counters", async () => {
    const first = await login(), second = await login();
    for (let i = 0; i < 20; i++) await lookup(i % 2 ? first : second, i % 2 ? email("recipient") : `absent${i}@example.test`).expect(i % 2 ? 200 : 404);
    problem(await lookup(second, email("recipient")).expect(429));
    expect((await db.owner.query("SELECT counter,cardinality(events) AS n FROM public.request_rate_limits WHERE counter LIKE 'recipient_lookup_%' ORDER BY counter")).rows)
      .toEqual([{ counter: "recipient_lookup_actor", n: 20 }, { counter: "recipient_lookup_ip", n: 20 }]);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.request_rate_limits WHERE counter LIKE 'login_%' AND cardinality(events)>0")).rows[0].n).toBe(0);
    // A second authorized identity shares the IP cap; it does not inherit the first actor's cap.
    const other = await login("otherManager");
    for (let i = 0; i < 10; i++) await lookup(other, email("recipient"), establishments[1]).expect(200);
    problem(await lookup(other, email("recipient"), establishments[1]).expect(429));
  });

  it("transfers atomically, audits only the debit, and recognizes the historical result after later administrative adjustments", async () => {
    const admin = await login("administrator"), manager = await login(); await fund(admin);
    const body = data(), result = await post(manager, body).expect(201).expect("Cache-Control", "no-store");
    expect(result.body).toEqual({ transferOperationId: body.transferOperationId, recipientId: body.recipientId, amount: 150, occurredAt: expect.any(String), balanceAfter: 850 });
    const rows = (await db.owner.query("SELECT * FROM public.credit_movements WHERE cmv_transfer_operation_id=$1 ORDER BY cmv_direction", [body.transferOperationId])).rows;
    expect(rows.map(row => [row.cmv_direction, row.cmv_amount, row.cmv_balance_after, row.cmv_origin, row.cmv_usr_responsible_id]))
      .toEqual([["credit", 150, 150, "human", users.get("manager")], ["debit", 150, 850, "human", users.get("manager")]]);
    expect(rows[0].cmv_occurred_at).toEqual(rows[1].cmv_occurred_at);
    expect((await db.owner.query("SELECT orc_cmv_id,orc_usr_responsible_id FROM public.operation_records WHERE orc_operation_type='promotional_transfer'")).rows)
      .toEqual([{ orc_cmv_id: rows[1].cmv_id, orc_usr_responsible_id: users.get("manager") }]);
    await admin.agent.post(`/api/v1/admin/establishments/${establishments[0]}/credits/decreases`).set("Origin", origin).set("X-CSRF-Token", admin.token)
      .send({ amount: 40, reasonType: "other", comment: "Ajuste posterior." }).expect(201);
    const before = await db.snapshot(tables);
    const repeated = await post(manager, { ...body, transferOperationId: body.transferOperationId.toUpperCase() }).expect(200);
    expect(repeated.body).toEqual(result.body); expect(await balance(null, establishments[0])).toBe(810);
    expect(await balance(users.get("recipient"), null)).toBe(150); expect(await db.snapshot(tables)).toEqual(before);
    for (const changed of [{ amount: 1 }, { concept: "Otro concepto" }, { recipientId: users.get("otherRecipient") }]) {
      problem(await post(manager, { ...body, ...changed }).expect(409));
    }
    const other = await login("otherManager"); problem(await post(other, body, establishments[1]).expect(409));
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("rejects unauthorized actors, CSRF, invalid bodies, missing recipients and insufficient balances without effects", async () => {
    const manager = await login(), admin = await login("administrator"), ordinary = await login("recipient"), other = await login("otherManager");
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken, body = data(), before = await db.snapshot(tables);
    for (const context of [admin, ordinary, other]) {
      problem(await post(context, body).expect(403)); problem(await lookup(context, email("recipient")).expect(403));
    }
    problem(await post({ agent, token }, body).expect(401)); problem(await lookup({ agent, token }, email("recipient")).expect(401));
    problem(await manager.agent.post(base() + "/transfers").set("Origin", origin).send(body).expect(403));
    problem(await manager.agent.post(base() + "/transfers").set("Origin", "https://foreign.test").set("X-CSRF-Token", manager.token).send(body).expect(403));
    for (const invalid of [null, [], true, "scalar"]) problem(await post(manager, invalid).expect(422));
    for (const changed of [{ transferOperationId: undefined }, { transferOperationId: "not-a-uuid" }, { transferOperationId: "00000000-0000-1000-8000-000000000000" },
      { recipientId: 1 }, { recipientId: "01" }, { amount: 0 }, { amount: 1.5 }, { concept: " \t" }, { concept: "NUL\0" }, { balanceAfter: 100 }]) {
      problem(await post(manager, { ...body, ...changed }).expect(422));
    }
    problem(await post(manager, { ...body, recipientId: "9223372036854775807" }).expect(404));
    problem(await post(manager, body).expect(409));
    problem(await manager.agent.post(base() + "/transfers").set("Origin", origin).set("X-CSRF-Token", manager.token).type("json").send("{").expect(400));
    problem(await manager.agent.post(base() + "/transfers").set("Origin", origin).set("X-CSRF-Token", manager.token).type("text").send("body").expect(415));
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it.each(["debit", "credit", "audit"])("rolls back balances, both movements and audit after a real %s insertion failure", async fault => {
    const admin = await login("administrator"), manager = await login(); await fund(admin);
    const before = await db.snapshot(tables), repository = fault === "audit" ? auditRepository : creditsRepository;
    const method = fault === "audit" ? "insertCreditOperation" : "insertTransferMovement", original = repository[method];
    vi.spyOn(repository, method).mockImplementation(async (...args) => {
      const row = await original(...args);
      if (fault === "audit" || args[1].direction === fault) throw new Error("Controlled failure after SQL insertion");
      return row;
    });
    problem(await post(manager, data()).expect(500)); expect(await db.snapshot(tables)).toEqual(before);
  });

  it.each([["identical", false, false], ["global collision", true, false], ["different intentions", false, true]])("handles overlapping %s UUID requests using persisted outcomes", async (_label, disjoint, different) => {
    const admin = await login("administrator"), first = await login(), second = await login(disjoint ? "otherManager" : "manager");
    await fund(admin, establishments[0], different ? 200 : 1000); if (disjoint) await fund(admin, establishments[1]);
    const body = data(), held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = creditsRepository.insertTransferMovement, lock = usersRepository.lockAdministrationUsers;
    let started = false;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (started && !disjoint) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    vi.spyOn(creditsRepository, "insertTransferMovement").mockImplementation(async (...args) => {
      if (started && disjoint && args[1].direction === "debit") waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      const row = await insert(...args);
      if (!started && args[1].direction === "debit") { started = true; held.resolve(); await release.promise; }
      return row;
    });
    const one = post(first, body).then(response => response); let two;
    try {
      await held.promise;
      const secondBody = disjoint ? { ...body, recipientId: users.get("otherRecipient") }
        : different ? { ...body, transferOperationId: randomUUID() } : body;
      two = post(second, secondBody, establishments[disjoint ? 1 : 0]).then(response => response);
      await waitForLock(await waiting.promise);
    } finally { release.resolve(); }
    const firstResult = await one, secondResult = await two;
    expect(firstResult.status).toBe(201); expect(secondResult.status).toBe(disjoint || different ? 409 : 200);
    if (!disjoint && !different) expect(secondResult.body).toEqual(firstResult.body); else problem(secondResult);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements WHERE cmv_transfer_operation_id=$1", [body.transferOperationId])).rows[0].n).toBe(2);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_operation_type='promotional_transfer'")).rows[0].n).toBe(1);
    expect(await balance(null, establishments[0])).toBe(different ? 50 : 850); expect(await balance(users.get("recipient"), null)).toBe(150);
    if (disjoint) { expect(await balance(null, establishments[1])).toBe(1000); expect(await balance(users.get("otherRecipient"), null)).toBe(0); }
  });

  it.each(["transfer", "adjustment"])("reconciles every balance and movement when %s wins a real race between different promotional debits", async winner => {
    const admin = await login("administrator"), manager = await login(); await fund(admin, establishments[0], 150);
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    for (const [method, operation] of [["lockTransferAccounts", "transfer"], ["lockEstablishmentCreditAccount", "adjustment"]]) {
      const original = creditsRepository[method];
      vi.spyOn(creditsRepository, method).mockImplementation(async (client, ...args) => {
        if (operation !== winner) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        const result = await original(client, ...args);
        if (operation === winner) { held.resolve(); await release.promise; }
        return result;
      });
    }
    const body = { ...data(), amount: 100 };
    const transfer = () => post(manager, body).then(response => response);
    const adjustment = () => admin.agent.post(`/api/v1/admin/establishments/${establishments[0]}/credits/decreases`)
      .set("Origin", origin).set("X-CSRF-Token", admin.token)
      .send({ amount: 100, reasonType: "correction", comment: "Carrera económica controlada." }).then(response => response);
    const first = winner === "transfer" ? transfer() : adjustment(); let second;
    try {
      await held.promise; second = winner === "transfer" ? adjustment() : transfer();
      await waitForLock(await waiting.promise);
    } finally { release.resolve(); }
    expect((await first).status).toBe(201); problem(await second); expect((await second).status).toBe(409);
    expect(await balance(null, establishments[0])).toBe(50);
    expect(await balance(users.get("recipient"), null)).toBe(winner === "transfer" ? 100 : 0);
    for (const accountId of accounts) {
      const history = (await db.owner.query(`SELECT cmv_direction,cmv_amount,cmv_balance_after FROM public.credit_movements
        WHERE cmv_cac_id=$1 ORDER BY cmv_id`, [accountId])).rows;
      let expected = 0;
      for (const movement of history) {
        expected += movement.cmv_direction === "credit" ? movement.cmv_amount : -movement.cmv_amount;
        expect(movement.cmv_balance_after).toBe(expected); expect(expected).toBeGreaterThanOrEqual(0);
      }
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$1", [accountId])).rows[0].cac_balance).toBe(expected);
    }
    expect((await db.owner.query(`SELECT record.orc_operation_type,movement.cmv_operation_type,movement.cmv_direction
      FROM public.operation_records record JOIN public.credit_movements movement ON movement.cmv_id=record.orc_cmv_id
      ORDER BY record.orc_id`)).rows).toEqual([
      { orc_operation_type: "credit_increase", cmv_operation_type: "admin_increase", cmv_direction: "credit" },
      { orc_operation_type: winner === "transfer" ? "promotional_transfer" : "credit_decrease",
        cmv_operation_type: winner === "transfer" ? "promotional_transfer" : "admin_decrease", cmv_direction: "debit" },
    ]);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements WHERE cmv_transfer_operation_id=$1", [body.transferOperationId])).rows[0].n)
      .toBe(winner === "transfer" ? 2 : 0);
  });

  it("revalidates a manager and revoked session after a real lock wait, and denies an inactive actor", async () => {
    const manager = await login(), admin = await login("administrator"); await fund(admin);
    const before = await db.snapshot(["credit_accounts", "credit_movements", "operation_records"]);
    const waiting = Promise.withResolvers(), original = usersRepository.lockAdministrationUsers;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return original(...args);
    });
    await db.owner.query("BEGIN"); let response;
    try {
      await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("manager")]);
      response = post(manager, data()).then(value => value); await waitForLock(await waiting.promise);
      await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL,usr_est_managed_id=NULL WHERE usr_id=$1", [users.get("manager")]);
      await usersRepository.deleteUserSessions(db.owner, users.get("manager")); await db.owner.query("COMMIT");
      expect((await response).status).toBe(401); problem(await response);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("manager")])).rows[0].n).toBe(0);
    } finally {
      await db.owner.query("ROLLBACK"); if (response) await response;
      await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [establishments[0], users.get("manager")]);
    }
    const renewed = await login();
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("manager")]);
    try { problem(await post(renewed, data()).expect(401)); problem(await lookup(renewed, email("recipient")).expect(401)); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("manager")]); }
    expect(await db.snapshot(["credit_accounts", "credit_movements", "operation_records"])).toEqual(before);
  });
});
