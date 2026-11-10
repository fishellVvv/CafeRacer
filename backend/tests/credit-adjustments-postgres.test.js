import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as creditsRepository from "../src/modules/credits/credits.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R04F03/R04F04 / API-127–130 administrative adjustments with isolated PostgreSQL", () => {
  let db, restore, pool, store, app, establishmentId;
  const users = new Map(), sessions = new Set(), accounts = [];
  const marker = "adjustment-" + randomUUID(), origin = "http://localhost:5173", password = "contraseña ficticia de ajustes 🔑";
  const email = label => `${marker}-${label}@example.test`;
  const tables = ["users", "credit_accounts", "credit_movements", "operation_records"];
  const body = { amount: 250, reasonType: "correction", comment: "Rectificación controlada." };
  const path = (promotional = false, increase = true, id = promotional ? establishmentId : users.get("target")) =>
    `/api/v1/admin/${promotional ? "establishments" : "users"}/${id}/credits/${increase ? "increases" : "decreases"}`;
  async function login(label = "admin") {
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", token)
      .send({ email: email(label), password }).expect(200);
    return { agent, token: (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const post = (context, endpoint = path(), data = body) => context.agent.post(endpoint)
    .set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send(JSON.stringify(data));
  function problem(response) {
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
    expect(response.body).toMatchObject({ status: response.status, type: "about:blank" });
    expect(response.headers["set-cookie"]).toBeUndefined();
  }
  async function clearAdjustments() {
    await db.owner.query(`DELETE FROM public.operation_records WHERE orc_cmv_id IN
      (SELECT cmv_id FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[]))`, [accounts]);
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=0 WHERE cac_id=ANY($1::bigint[])", [accounts]);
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
    app = createApp({ sessionPool: pool, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin }) });
    const hash = await hashPassword(password);
    for (const label of ["admin", "second", "target", "manager"]) {
      const id = await usersRepository.insertUser(db.owner, { name: "Prueba", lastName: "Ajustes", phone: "+34 000", email: email(label) }, hash);
      users.set(label, id); await creditsRepository.insertUserCreditAccount(db.owner, id);
    }
    await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=ANY($1::bigint[])", [[users.get("admin"), users.get("second")]]);
    establishmentId = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active) VALUES ($1,'Fixture',false) RETURNING est_id", [marker])).rows[0].est_id;
    await db.owner.query("INSERT INTO public.credit_accounts(cac_est_id) VALUES ($1)", [establishmentId]);
    await db.owner.query("UPDATE public.users SET usr_administrative_role='establishment_manager',usr_est_managed_id=$1 WHERE usr_id=$2", [establishmentId, users.get("manager")]);
    accounts.push(...(await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[]) OR cac_est_id=$2", [[...users.values()], establishmentId])).rows.map(row => row.cac_id));
  });
  beforeEach(async () => {
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
    await clearAdjustments(); await db.clearRequestLimits({ emails: [...users.keys()].map(email) });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        await clearAdjustments();
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users.values()]]);
        if (establishmentId) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [establishmentId]);
        await db.clearRequestLimits({ emails: [...users.keys()].map(email) }); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("API-145 lists exactly the authorized fields, including inactive establishments, with case-insensitive ordering and stable ties", async () => {
    const created = [];
    const admin = await login(), ordinary = await login("target"), manager = await login("manager");
    const agent = request.agent(app), endpoint = "/api/v1/admin/establishments";
    try {
      for (const [name, active] of [["A-" + marker, true], ["a-" + marker, false], ["Z-" + marker, false]]) {
        const row = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude)
          VALUES ($1,'Dirección de prueba',$2,37,-5) RETURNING est_id`, [name, active])).rows[0];
        created.push(row.est_id);
      }
      const before = await db.snapshot(["establishments", ...tables]);
      const response = await admin.agent.get(endpoint).expect(200).expect("Cache-Control", "no-store");
      expect(response.body.items).toHaveLength(4);
      expect(response.body.items.map(item => item.id)).toEqual([created[0], created[1], establishmentId, created[2]]);
      for (const item of response.body.items) {
        expect(Object.keys(item).sort()).toEqual(["active", "address", "id", "tradeName"]);
        expect(typeof item.id).toBe("string"); expect(typeof item.tradeName).toBe("string"); expect(typeof item.address).toBe("string");
      }
      expect(response.body.items.filter(item => !item.active)).toHaveLength(3);
      problem(await agent.get(endpoint).expect(401));
      for (const context of [ordinary, manager]) problem(await context.agent.get(endpoint).expect(403));
      for (const query of ["?page=1", "?active=true", "?sort=name&sort=id"]) problem(await admin.agent.get(endpoint + query).expect(400));
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
      try { problem(await admin.agent.get(endpoint).expect(401)); }
      finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
      expect(await db.snapshot(["establishments", ...tables])).toEqual(before);
    } finally {
      if (created.length) await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [created]);
    }
  });

  it.each([false, true])("increments and reduces the real %s promotional account, preserving immutable movements and a single audit each", async promotional => {
    const admin = await login();
    // A deactivated personal holder and an inactive establishment can still receive administrative adjustments.
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("target")]);
    try {
      const response = await post(admin, path(promotional)).expect(201).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ id: expect.stringMatching(/^[1-9]\d*$/u), occurredAt: expect.any(String),
        operationType: "admin_increase", direction: "credit", amount: 250, balanceAfter: 250,
        concept: "Incremento administrativo", origin: "human", reasonType: body.reasonType, comment: body.comment, details: null });
      expect(new Date(response.body.occurredAt).toISOString()).toBe(response.body.occurredAt);
      expect(response.headers["set-cookie"]).toBeUndefined();
      const original = (await db.owner.query("SELECT * FROM public.credit_movements WHERE cmv_id=$1", [response.body.id])).rows[0];
      const reduced = await post(admin, path(promotional, false), { ...body, amount: 250, reasonType: "other" }).expect(201);
      expect(reduced.body).toMatchObject({ operationType: "admin_decrease", direction: "debit", balanceAfter: 0, amount: 250, details: null });
      expect((await db.owner.query("SELECT * FROM public.credit_movements WHERE cmv_id=$1", [response.body.id])).rows[0]).toEqual(original);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$1", [original.cmv_cac_id])).rows[0].cac_balance).toBe(0);
      expect((await db.owner.query(`SELECT orc_operation_type,orc_origin,orc_usr_responsible_id,orc_cmv_id,orc_previous_values,orc_new_values
        FROM public.operation_records WHERE orc_cmv_id=ANY($1::bigint[]) ORDER BY orc_id`, [[response.body.id, reduced.body.id]])).rows)
        .toEqual([response.body, reduced.body].map((movement, index) => ({ orc_operation_type: index ? "credit_decrease" : "credit_increase",
          orc_origin: "human", orc_usr_responsible_id: users.get("admin"), orc_cmv_id: movement.id, orc_previous_values: null, orc_new_values: null })));
      expect(original.cmv_usr_responsible_id).toBe(users.get("admin"));
      for (const sql of ["UPDATE public.credit_movements SET cmv_amount=1 WHERE cmv_id=$1", "DELETE FROM public.credit_movements WHERE cmv_id=$1"]) {
        await expect(db.application.query(sql, [original.cmv_id])).rejects.toMatchObject({ code: "42501" });
      }
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("target")]); }
  });

  it("rejects invalid input and resources without any partial business effects", async () => {
    const admin = await login(), before = await db.snapshot(tables);
    const invalid = [null, [], {}, { ...body, amount: "1" }, { ...body, amount: 0 }, { ...body, amount: -1 },
      { ...body, amount: 1.5 }, { ...body, amount: 2147483648 }, { ...body, reasonType: "unknown" },
      { ...body, reasonType: null }, { amount: 1, comment: "Motivo ausente" }, { amount: 1, reasonType: "other" },
      { ...body, comment: " \t\n" }, { ...body, balanceAfter: 100 }, { ...body, responsibleId: users.get("admin") }];
    for (const promotional of [false, true]) {
      for (const data of invalid) problem(await post(admin, path(promotional), data).expect(422));
      problem(await post(admin, path(promotional, true, "0")).expect(400));
      problem(await post(admin, path(promotional, true, "%XX")).expect(400));
      problem(await post(admin, path(promotional, true, "9223372036854775807")).expect(404));
      problem(await post(admin, path(promotional) + "?unexpected=1").expect(400));
      problem(await admin.agent.post(path(promotional)).set("Origin", origin).set("X-CSRF-Token", admin.token).type("json").send("{").expect(400));
      problem(await admin.agent.post(path(promotional)).set("Origin", origin).set("X-CSRF-Token", admin.token).type("text").send("body").expect(415));
      problem(await post(admin, path(promotional, false)).expect(409));
    }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it("requires an active general administrator, a valid session, origin and CSRF for all four operations", async () => {
    const admin = await login(), ordinary = await login("target"), manager = await login("manager");
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    const before = await db.snapshot(tables);
    for (const promotional of [false, true]) for (const increase of [false, true]) {
      const endpoint = path(promotional, increase);
      problem(await post({ agent, token }, endpoint).expect(401));
      for (const context of [ordinary, manager]) problem(await post(context, endpoint).expect(403));
      problem(await admin.agent.post(endpoint).set("Origin", origin).send(body).expect(403));
      problem(await admin.agent.post(endpoint).set("Origin", "https://foreign.test").set("X-CSRF-Token", admin.token).send(body).expect(403));
    }
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [users.get("admin")]);
    try { problem(await post(admin).expect(401)); }
    finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [users.get("admin")]); }
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it.each(["movement", "audit"])("rolls back the balance, movement and audit when %s insertion fails", async fault => {
    const admin = await login(), before = await db.snapshot(tables);
    const repository = fault === "movement" ? creditsRepository : auditRepository;
    const method = fault === "movement" ? "insertAdministrativeCreditMovement" : "insertCreditOperation", original = repository[method];
    vi.spyOn(repository, method).mockImplementationOnce(async (...args) => { await original(...args); throw new Error("Controlled failure after SQL insertion"); });
    problem(await post(admin).expect(500));
    expect(await db.snapshot(tables)).toEqual(before);
  });

  it.each([false, true])("serializes overlapping reductions on a %s promotional account without overspending", async promotional => {
    const first = await login(), second = await login("second");
    await post(first, path(promotional), { ...body, amount: 100 }).expect(201);
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const method = promotional ? "lockEstablishmentCreditAccount" : "lockPersonalCreditAccount", original = creditsRepository[method];
    const lockUsers = usersRepository.lockAdministrationUsers;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (args[1] === users.get("second")) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lockUsers(...args);
    });
    let calls = 0;
    vi.spyOn(creditsRepository, method).mockImplementation(async (...args) => {
      const index = calls++;
      const account = await original(...args);
      if (index === 0) { held.resolve(); await release.promise; }
      return account;
    });
    const one = post(first, path(promotional, false), { ...body, amount: 80 }).then(response => response);
    let two;
    try { await held.promise; two = post(second, path(promotional, false), { ...body, amount: 80 }).then(response => response); await waitForLock(await waiting.promise); }
    finally { release.resolve(); }
    expect((await one).status).toBe(201); problem(await two); expect((await two).status).toBe(409);
    const rows = (await db.owner.query("SELECT cmv_amount,cmv_balance_after FROM public.credit_movements ORDER BY cmv_id")).rows;
    expect(rows).toEqual([{ cmv_amount: 100, cmv_balance_after: 100 }, { cmv_amount: 80, cmv_balance_after: 20 }]);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.operation_records WHERE orc_cmv_id IS NOT NULL")).rows[0].n).toBe(2);
    expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[]) ORDER BY cac_balance DESC", [accounts])).rows[0].cac_balance).toBe(20);
  });

  it.each(["consumption", "adjustment"])("keeps the personal ledger consistent when %s wins against a different debit", async winner => {
    const { consumeReservationCredits, InsufficientCreditsError } = await import("../src/modules/credits/credits.service.js");
    const admin = await login(); await post(admin, path(), { ...body, amount: 100 }).expect(201);
    const blockId = (await db.owner.query(`INSERT INTO public.parking_blocks
      (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,'2030-03-01T12:00Z','2030-03-01T13:00Z',2,70,false) RETURNING pbl_id`, [establishmentId])).rows[0].pbl_id;
    const client = await pool.connect(), held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    let consumption, adjustment;
    try {
      const pid = (await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      if (winner === "consumption") {
        const original = usersRepository.lockAdministrationUsers;
        vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
          waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return original(...args);
        });
      } else {
        const original = creditsRepository.lockPersonalCreditAccount;
        vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementationOnce(async (...args) => {
          const account = await original(...args); held.resolve(); await release.promise; return account;
        });
      }
      async function runConsumption() {
        try {
          await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
          // Model the documented caller lock order only; this fixture does not implement
          // reservation authorization, capacity, endpoints or confirmation audit from I05.
          await client.query("SELECT est_id FROM public.establishments WHERE est_id=$1 FOR KEY SHARE", [establishmentId]);
          await client.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("target")]);
          await client.query("SELECT pbl_id FROM public.parking_blocks WHERE pbl_id=$1 FOR NO KEY UPDATE", [blockId]);
          const id = (await client.query(`INSERT INTO public.reservations
            (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
            VALUES ($1,$2,$3,clock_timestamp(),'confirmed',70) RETURNING rsv_id`, [users.get("target"), blockId, establishmentId])).rows[0].rsv_id;
          const movement = await consumeReservationCredits(client, id);
          if (winner === "consumption") { held.resolve(); await release.promise; }
          await client.query("COMMIT"); return { id, movement };
        } catch (error) { await client.query("ROLLBACK"); return { error }; }
      }
      const reduce = () => post(admin, path(false, false), { ...body, amount: 70 }).then(response => response);
      try {
        if (winner === "consumption") consumption = runConsumption(); else adjustment = reduce();
        await held.promise;
        if (winner === "consumption") { adjustment = reduce(); await waitForLock(await waiting.promise); }
        else { consumption = runConsumption(); await waitForLock(pid); }
      } finally { release.resolve(); }
      const consumed = await consumption, adjusted = await adjustment;
      if (winner === "consumption") {
        expect(consumed.movement).toMatchObject({ amount: 70, balanceAfter: 30 }); expect(adjusted.status).toBe(409); problem(adjusted);
      } else {
        expect(adjusted.status).toBe(201); expect(consumed.error).toBeInstanceOf(InsufficientCreditsError);
      }
      const history = (await db.owner.query(`SELECT cmv_operation_type,cmv_direction,cmv_amount,cmv_balance_after,cmv_rsv_id
        FROM public.credit_movements WHERE cmv_cac_id=(SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1) ORDER BY cmv_id`, [users.get("target")])).rows;
      expect(history).toEqual([
        { cmv_operation_type: "admin_increase", cmv_direction: "credit", cmv_amount: 100, cmv_balance_after: 100, cmv_rsv_id: null },
        { cmv_operation_type: winner === "consumption" ? "reservation_consumption" : "admin_decrease",
          cmv_direction: "debit", cmv_amount: 70, cmv_balance_after: 30, cmv_rsv_id: winner === "consumption" ? consumed.id : null },
      ]);
      expect((await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [users.get("target")])).rows[0].cac_balance)
        .toBe(history.reduce((sum, row) => sum + (row.cmv_direction === "credit" ? row.cmv_amount : -row.cmv_amount), 0));
      expect((await db.owner.query("SELECT orc_operation_type FROM public.operation_records ORDER BY orc_id")).rows.map(row => row.orc_operation_type))
        .toEqual(winner === "consumption" ? ["credit_increase"] : ["credit_increase", "credit_decrease"]);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.reservations WHERE rsv_pbl_id=$1", [blockId])).rows[0].n)
        .toBe(winner === "consumption" ? 1 : 0);
    } finally {
      release.resolve(); await Promise.allSettled([consumption, adjustment]);
      await client.query("ROLLBACK"); client.release();
      await clearAdjustments();
      await db.owner.query("DELETE FROM public.reservations WHERE rsv_pbl_id=$1", [blockId]);
      await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=$1", [blockId]);
    }
  });

  it("revalidates administrative context and session after a real user lock wait without resurrecting the revoked session", async () => {
    const admin = await login(), waiting = Promise.withResolvers(), original = usersRepository.lockAdministrationUsers;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return original(...args);
    });
    await db.owner.query("BEGIN");
    let response;
    try {
      await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [users.get("admin")]);
      response = post(admin).then(value => value); await waitForLock(await waiting.promise);
      await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL WHERE usr_id=$1", [users.get("admin")]);
      await usersRepository.deleteUserSessions(db.owner, users.get("admin")); await db.owner.query("COMMIT");
      problem(await response); expect((await response).status).toBe(401);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions WHERE sess->'user'->>'id'=$1", [users.get("admin")])).rows[0].n).toBe(0);
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.credit_movements")).rows[0].n).toBe(0);
    } finally {
      await db.owner.query("ROLLBACK"); if (response) await response;
      await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [users.get("admin")]);
    }
  });
});
