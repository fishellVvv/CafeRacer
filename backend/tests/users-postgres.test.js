import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import argon2 from "argon2";
import pino from "pino";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";

import { sessionConfiguration } from "../src/security/session-config.js";
import * as credits from "../src/modules/credits/credits.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R01F01 registration with isolated PostgreSQL 18", () => {
  let db, pool, store, app, restore, agent, token, logger, logs;
  const ownedSessions = new Set(), emails = new Set();
  const marker = "registration-" + randomUUID();
  const origin = "http://localhost:5173";
  const password = "  contraseña ficticia 🔑  ";
  const email = label => { const value = `${marker}-${label}@example.test`; emails.add(value); return value; };
  const body = address => ({ name: "Ángela 李", lastName: "Prueba ficticia", phone: "+34 (000) 123-456", email: address, password });
  const post = (payload, client = agent, csrf = token) => client.post("/api/v1/users")
    .set("Origin", origin).set("X-CSRF-Token", csrf).send(payload);

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(0);
    restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    expect((await pool.query("SELECT current_database() AS database,current_user AS role")).rows[0])
      .toEqual({ database: "caferacer_test", role: "caferacer_app" });
    const { createApp } = await import("../src/app.js");
    const { createSessionStore } = await import("../src/security/sessions.js");
    ({ logger } = await import("../src/logging/logger.js"));
    store = createSessionStore(pool);
    const set = store.set.bind(store);
    store.set = (sid, data, callback) => { ownedSessions.add(sid); set(sid, data, callback); };
    app = createApp({ sessionConfig: sessionConfiguration({
      SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin,
    }), sessionPool: pool, sessionStore: store });
    agent = request.agent(app);
    token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;

  });
  beforeEach(async () => { await db.clearRequestLimits({ emails: [...emails] }); });
  afterAll(async () => {
    try {
      if (store) await store.close();
      if (pool) await pool.end();
      if (db?.before) {
        await db.owner.query("BEGIN");
        try {
          const { rows } = await db.owner.query("SELECT usr_id,usr_name,usr_phone FROM public.users WHERE lower(btrim(usr_email))=ANY($1::text[])", [[...emails]]);
          for (const row of rows) expect(row).toMatchObject({ usr_name: "Ángela 李", usr_phone: "+34 (000) 123-456" });
          const ids = rows.map(row => row.usr_id);
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...ownedSessions]]);
          await db.owner.query("COMMIT");
        } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
        await db.clearRequestLimits({ emails: [...emails] });
        await db.verifyRestored({ registeredUsers: true });
        const remaining = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
        expect(remaining).toBe(0);
      }
    } finally { if (restore) restore(); if (db) await db.close(); }
  });

  it("persists a public account and a zero balance atomically through caferacer_app, returning only id", async () => {
    const address = email("persist");
    const response = await post(body(` \t${address}\n`)).expect(201).expect("Cache-Control", "no-store");

    expect(Object.keys(response.body)).toEqual(["id"]);
    expect(response.body.id).toMatch(/^[1-9]\d*$/u);
    expect(response.headers.location).toBeUndefined();
    expect(response.headers["set-cookie"]).toBeUndefined();
    const { rows: [user] } = await db.application.query("SELECT * FROM public.users WHERE usr_id=$1", [response.body.id]);
    expect(user).toMatchObject({ usr_name: "Ángela 李", usr_last_name: "Prueba ficticia", usr_phone: "+34 (000) 123-456",
      usr_email: address, usr_active: true, usr_administrative_role: null, usr_est_managed_id: null });
    expect((await db.application.query("SELECT cac_balance,cac_est_id FROM public.credit_accounts WHERE cac_usr_id=$1", [user.usr_id])).rows)
      .toEqual([{ cac_balance: 0, cac_est_id: null }]);
    for (const [table, key] of [["memberships", "mbr_usr_id"], ["membership_requests", "mrq_usr_id"]]) {
      expect((await db.application.query(`SELECT count(*)::int AS n FROM public.${table} WHERE ${key}=$1`, [user.usr_id])).rows[0].n).toBe(0);
    }
    for (const table of ["credit_movements", "operation_records"]) {
      expect((await db.application.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n).toBe(0);
    }
  });

  it("stores Argon2id with independent random salts and verifies exact, unmodified passwords", async () => {
    await post(body(email("salt-a"))).expect(201);
    await post(body(email("salt-b"))).expect(201);
    const { rows } = await db.application.query("SELECT usr_password_hash AS hash FROM public.users WHERE usr_email=ANY($1::text[]) ORDER BY usr_email",
      [[`${marker}-salt-a@example.test`, `${marker}-salt-b@example.test`]]);
    expect(rows).toHaveLength(2); expect(rows[0].hash).not.toBe(rows[1].hash);
    for (const { hash } of rows) {
      expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/u);
      expect(Buffer.from(hash.split("$")[4], "base64")).toHaveLength(16);
      expect(Buffer.from(hash.split("$")[5], "base64")).toHaveLength(32);
      expect(hash).not.toContain(password);
      expect(await argon2.verify(hash, password)).toBe(true);
      expect(await argon2.verify(hash, password.trim())).toBe(false);
      expect(await argon2.verify(hash, "contraseña equivocada")).toBe(false);
    }
  });

  it("rejects normalized email duplicates (including inactive accounts) with safe 409 and no second credit account", async () => {
    const address = email("duplicate");
    const first = await post(body(address)).expect(201);
    for (const variant of [address, ` \t${address.toUpperCase()}\n`]) {
      const response = await post(body(variant)).expect(409).expect("Content-Type", /application\/problem\+json/u);
      expect(JSON.stringify(response.body)).not.toMatch(/23505|usr_|INSERT|argon2/u);
    }
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [first.body.id]);
    await post(body(address)).expect(409);
    expect((await db.application.query("SELECT count(*)::int AS n FROM public.users WHERE lower(btrim(usr_email))=lower(btrim($1))", [address])).rows[0].n).toBe(1);
    expect((await db.application.query("SELECT count(*)::int AS n FROM public.credit_accounts WHERE cac_usr_id=$1", [first.body.id])).rows[0].n).toBe(1);
  });

  it("two independent HTTP sessions racing for the same email yield exactly one 201 and one 409", async () => {
    const address = email("concurrent"), second = request.agent(app);
    const secondToken = (await second.get("/api/v1/auth/csrf")).body.csrfToken;
    const results = await Promise.all([post(body(address)), post(body(address.toUpperCase()), second, secondToken)]);
    expect(results.map(result => result.status).sort()).toEqual([201, 409]);
    expect((await db.application.query(`SELECT count(*)::int AS n FROM public.users u
      JOIN public.credit_accounts a ON a.cac_usr_id=u.usr_id WHERE lower(btrim(u.usr_email))=lower(btrim($1))`, [address])).rows[0].n).toBe(1);
  });

  it("a controlled invalid credit INSERT causes a real CHECK failure and rolls back the already inserted user", async () => {
    const address = email("rollback");
    vi.spyOn(credits, "insertUserCreditAccount").mockImplementationOnce(async (client, id) => {
      await client.query("INSERT INTO public.credit_accounts(cac_usr_id,cac_balance) VALUES($1,-1)", [id]);
    });
    await post(body(address)).expect(500);
    expect((await db.application.query("SELECT count(*)::int AS n FROM public.users WHERE usr_email=$1", [address])).rows[0].n).toBe(0);
    expect((await db.application.query("SELECT count(*)::int AS n FROM public.credit_accounts WHERE cac_balance<0")).rows[0].n).toBe(0);
  });

  it("invalid bodies, forbidden fields, CSRF tokens and origins have no functional effects", async () => {
    const before = (await db.snapshot(["users", "credit_accounts"])).data;
    const address = email("rejected");
    await post({ ...body(address), administrativeRole: "general_administrator" }).expect(422);
    const missing = body(address); delete missing.password;
    await post(missing).expect(422);
    await agent.post("/api/v1/users").set("Origin", origin).send(body(address)).expect(403);
    await post(body(address), agent, "invalid").expect(403);
    const foreign = (await request(app).get("/api/v1/auth/csrf")).body.csrfToken;
    await post(body(address), agent, foreign).expect(403);
    await agent.post("/api/v1/users").set("Origin", "https://attacker.test").set("X-CSRF-Token", token).send(body(address)).expect(403);
    expect((await db.snapshot(["users", "credit_accounts"])).data).toEqual(before);
  });

  it("registration leaves every technical session anonymous, reuses CSRF and exposes no credentials in responses or actual logs", async () => {
    logs = [];
    vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
    const response = await post(body(email("safe"))).expect(201);
    await post(body(`${marker}-safe@example.test`)).expect(409);
    expect((await agent.get("/api/v1/auth/csrf")).body.csrfToken).toBe(token);
    const { rows } = await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...ownedSessions]]);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(Object.keys(row.sess).sort()).toEqual(["cookie", "createdAt", "csrfToken"]);
    const exposed = JSON.stringify([response.body, logs]);
    expect(exposed).not.toContain(password); expect(exposed).not.toMatch(/\$argon2|usr_password_hash|PGPASSWORD/u);
  });
});
