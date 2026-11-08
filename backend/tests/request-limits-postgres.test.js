import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import pg from "pg";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { integrationEvidence } from "./support/integration-evidence.js";
import { resultFile } from "../db/evidence.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import * as credits from "../src/modules/credits/credits.repository.js";
import { verifyRequestLimitPrivileges } from "../db/request-limit-verification.js";
import { readCatalog, verifyCatalog } from "../db/verification.js";

const origin = "http://localhost:5173", password = "  contraseña ficticia API80 🔑  ";
const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin, TRUST_PROXY: "127.0.0.1,::1" });
describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-80 isolated PostgreSQL and shared HTTP limits", () => {
  let db, pool, app, second, restore, evidence, active, inactive;
  const pools = [], stores = [], sessions = new Set(), emails = new Set(), marker = "limits-" + randomUUID();
  const address = label => `${marker}-${label}@example.test`;
  const body = email => ({ name: "API80 ficticia", lastName: "Prueba", phone: "000-API80", email, password });
  const check = (name, operation) => it(name, () => evidence.check(name, operation), 20000);
  async function context(target = app) {
    const agent = request.agent(target), response = await agent.get("/api/v1/auth/csrf").expect(200);
    return { agent, token: response.body.csrfToken };
  }
  const post = (ctx, path, data, ip = "198.51.100.1") => ctx.agent.post(path).set("Origin", origin)
    .set("X-Forwarded-For", ip).set("X-CSRF-Token", ctx.token).send(data);
  function register(ctx, label, ip) {
    const email = address(label); emails.add(email); return post(ctx, "/api/v1/users", body(email), ip);
  }
  const login = (ctx, email, ip, secret = "contraseña equivocada") => post(ctx, "/api/v1/auth/login", { email, password: secret }, ip);
  async function counts() {
    return (await db.owner.query("SELECT counter,encode(subject,'hex') AS subject,cardinality(events)::int AS n FROM public.request_rate_limits ORDER BY counter,subject")).rows;
  }
  async function count(counter) { return (await counts()).filter(row => row.counter === counter).reduce((sum, row) => sum + row.n, 0); }

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile("request-limits-postgres"), [
      ["test", new URL(import.meta.url)],
      ...["request-limits", "request-limits.repository"].map(name => [name, new URL(`../src/security/${name}.js`, import.meta.url)]),
      ["middleware", new URL("../src/middleware/account-request-limits.js", import.meta.url)],
      ["migration", new URL("../db/migrations/20261108185602_request_rate_limits.sql", import.meta.url)],
      ["policy", new URL("../db/security/request-limit-privileges.sql", import.meta.url)],
      ["contract", new URL("../db/request-limit-verification.js", import.meta.url)],
      ["app", new URL("../src/app.js", import.meta.url)],
      ...["users", "auth"].flatMap(module => ["controller", "service", "repository"].map(name =>
        [module + "-" + name, new URL(`../src/modules/${module}/${module}.${name}.js`, import.meta.url)])),
    ]);
    await evidence.check("approved empty test target and two independent application pools", async () => {
      db = await new PostgresSandbox().open();
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(0);
      expect(await counts()).toEqual([]);
      restore = installTestEnvironment(db.config.app);
      ({ pool } = await import("../src/db/pool.js")); pools.push(pool);
      const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
      const api = connection => {
        const store = createSessionStore(connection); stores.push(store);
        const set = store.set.bind(store); store.set = (id, value, done) => { sessions.add(id); set(id, value, done); };
        return createApp({ sessionConfig: config, sessionPool: connection, sessionStore: store });
      };
      app = api(pool); const independent = new pg.Pool(db.config.app); pools.push(independent); second = api(independent);
      const fixture = await context();
      active = (await register(fixture, "active", "198.51.100.200").expect(201)).body.id;
      inactive = (await register(fixture, "inactive", "198.51.100.200").expect(201)).body.id;
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [inactive]);
    });
  });
  beforeEach(async () => { await db.clearRequestLimits(); });
  afterAll(async () => {
    try {
      await Promise.all(stores.map(store => store.close())); await Promise.all(pools.map(pool => pool.end()));
      if (db?.before) {
        await db.owner.query("BEGIN");
        try {
          const { rows } = await db.owner.query("SELECT usr_id,usr_email,usr_name,usr_phone FROM public.users WHERE usr_email=ANY($1::text[])", [[...emails]]);
          for (const row of rows) { expect(row.usr_email.startsWith(marker)).toBe(true); expect(row.usr_name).toBe("API80 ficticia"); expect(row.usr_phone).toBe("000-API80"); }
          const ids = rows.map(row => row.usr_id);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], ids]);
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("COMMIT");
        } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
        await db.clearRequestLimits(); evidence.run.database = await db.verifyRestored({ registeredUsers: true });
        evidence.run.technicalRowsRemaining = (await db.owner.query("SELECT (SELECT count(*) FROM public.http_sessions)+(SELECT count(*) FROM public.request_rate_limits) AS n")).rows[0].n;
        expect(Number(evidence.run.technicalRowsRemaining)).toBe(0);
      }
    } finally { if (restore) restore(); if (db) await db.close(); evidence?.save(); }
  });

  check("20 real registrations per hour/IP; attempt 21 creates no account and even a failing result is blocked", async () => {
    const ctx = await context();
    for (let i = 0; i < 20; i++) await register(ctx, "success-" + i).expect(201);
    await register(ctx, "success-excess").expect(429);
    await post(ctx, "/api/v1/users", {}).expect(429);
    expect(await count("registration_success_ip")).toBe(20); expect(await count("registration_failure_ip")).toBe(0);
    expect((await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=$1", [address("success-excess")])).rows).toEqual([]);
  });
  check("10 client failures per hour/IP independently include validation, duplicates, parser and CSRF rejections", async () => {
    const ctx = await context();
    for (let i = 0; i < 3; i++) await post(ctx, "/api/v1/users", {}).expect(422);
    for (let i = 0; i < 3; i++) await post(ctx, "/api/v1/users", body(address("active").toUpperCase())).expect(409);
    for (let i = 0; i < 2; i++) await ctx.agent.post("/api/v1/users").set("Origin", origin).set("X-Forwarded-For", "198.51.100.1").send({}).expect(403);
    for (let i = 0; i < 2; i++) await ctx.agent.post("/api/v1/users").set("Origin", origin).set("X-Forwarded-For", "198.51.100.1").set("X-CSRF-Token", ctx.token).type("json").send('{"email":').expect(400);
    await register(ctx, "failure-excess").expect(429);
    expect(await count("registration_failure_ip")).toBe(10); expect(await count("registration_success_ip")).toBe(0);
  });
  check("a rolled-back registration server error consumes no capacity and leaves no partial account", async () => {
    const ctx = await context();
    vi.spyOn(credits, "insertUserCreditAccount").mockRejectedValueOnce(Object.assign(new Error("private fault marker"), { code: "57P03" }));
    const response = await register(ctx, "technical-failure").expect(503);
    expect(response.body).not.toHaveProperty("id"); expect(JSON.stringify(response.body)).not.toContain("private fault marker");
    expect(await counts()).toEqual([]);
    expect((await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=$1", [address("technical-failure")])).rows).toEqual([]);
    await register(ctx, "after-technical").expect(201); expect(await count("registration_success_ip")).toBe(1);
  });
  check("30 real login credential failures per 15 minutes/IP are shared across independent pools", async () => {
    const first = await context(), other = await context(second);
    for (let i = 0; i < 30; i++) await login(i % 2 ? first : other, address("unknown-" + i), "198.51.100.2").expect(401);
    const response = await login(other, address("active"), "198.51.100.2", password).expect(429);
    expect(response.headers["content-type"]).toMatch(/application\/problem\+json/u); expect(response.headers["cache-control"]).toBe("no-store");
    expect(await count("login_failure_ip")).toBe(30); expect(await count("login_failure_email")).toBe(30);
  });
  check("10 login failures per canonical destination span different IPs; valid credentials are blocked when saturated", async () => {
    const ctx = await context();
    for (let i = 0; i < 10; i++) await login(ctx, ` \t${address("active").toUpperCase()}\n `, `198.51.100.${10 + i}`).expect(401);
    await login(ctx, address("active"), "198.51.100.30", password).expect(429);
    expect(await count("login_failure_email")).toBe(10);
    expect((await counts()).filter(row => row.counter === "login_failure_email")).toHaveLength(1);
  });
  check("successful logins consume/reset no failed counters; validation and CSRF are not credential failures", async () => {
    const ctx = await context(); await login(ctx, address("active"), "198.51.100.40").expect(401);
    const before = await counts();
    const response = await login(ctx, address("active"), "198.51.100.40", password).expect(200);
    sessions.add(decodeURIComponent(response.headers["set-cookie"][0].split(";")[0].split("=")[1]).slice(2).split(".")[0]);
    expect(await counts()).toEqual(before);
    const invalid = await context();
    await post(invalid, "/api/v1/auth/login", {}, "198.51.100.40").expect(422);
    await invalid.agent.post("/api/v1/auth/login").set("Origin", origin).send({}).expect(403);
    expect(await counts()).toEqual(before);
  });
  check("unknown and inactive accounts have the same generic rejection and identical failure accounting", async () => {
    const ctx = await context();
    const unknown = await login(ctx, address("missing"), "198.51.100.50", password).expect(401);
    const disabled = await login(ctx, address("inactive"), "198.51.100.51", password).expect(401);
    expect(unknown.body).toEqual(disabled.body); expect(await count("login_failure_ip")).toBe(2); expect(await count("login_failure_email")).toBe(2);
  });
  for (const [counter, limit, minutes, kind] of [["registration_success_ip", 20, 60, "registration"], ["registration_failure_ip", 10, 60, "registration"], ["login_failure_ip", 30, 15, "login"], ["login_failure_email", 10, 15, "login"]]) {
    check(`${counter}: independently dated sliding fixtures expire individually without fixed-window resets`, async () => {
      const { createRequestLimiter } = await import("../src/security/request-limits.js"), { requestLimitRepository } = await import("../src/security/request-limits.repository.js");
      const limiter = createRequestLimiter(requestLimitRepository(pool)); const { HttpError } = await import("../src/http/http-error.js");
      const action = counter === "registration_success_ip" ? async () => true : async () => { throw new HttpError(kind === "login" ? 401 : 422, "Rejected"); };
      for (let i = 0; i < limit; i++) await limiter.run(kind, "198.51.100.60", counter === "login_failure_ip" ? address("sliding-" + i) : address("sliding"), action).catch(error => expect(error.status).toBe(kind === "login" ? 401 : 422));
      await expect(limiter.run(kind, "198.51.100.60", address("sliding"), action)).rejects.toMatchObject({ status: 429 });
      await db.owner.query(`UPDATE public.request_rate_limits SET events=ARRAY[clock_timestamp()-($2::int*interval '1 minute')-interval '1 second'] || array_fill(clock_timestamp(),ARRAY[$3::int-1]) WHERE counter=$1`, [counter, minutes, limit]);
      if (counter === "registration_success_ip") await expect(limiter.run(kind, "198.51.100.60", address("sliding"), action)).resolves.toBe(true);
      else await expect(limiter.run(kind, "198.51.100.60", address("sliding"), action)).rejects.toMatchObject({ status: kind === "login" ? 401 : 422 });
      const rows = await db.owner.query("SELECT cardinality(events)::int AS n,min_time>clock_timestamp()-($2::int*interval '1 minute') AS live FROM public.request_rate_limits CROSS JOIN LATERAL (SELECT min(t) AS min_time FROM unnest(events) t) x WHERE counter=$1", [counter, minutes]);
      expect(rows.rows.every(row => row.n === limit && row.live)).toBe(true);
    });
  }
  check("concurrent real registrations at capacity admit one outcome across instances, without excess accounts", async () => {
    const ctx = await context(), other = await context(second);
    for (let i = 0; i < 19; i++) await register(ctx, "race-before-" + i, "198.51.100.70").expect(201);
    const results = await Promise.all([register(ctx, "race-one", "198.51.100.70"), register(other, "race-two", "198.51.100.70"), register(ctx, "race-three", "198.51.100.70")]);
    expect(results.map(row => row.status).sort()).toEqual([201, 429, 429]); expect(await count("registration_success_ip")).toBe(20);
    expect((await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=ANY($1::text[])", [[address("race-one"), address("race-two"), address("race-three")]])).rows).toHaveLength(1);
  });
  check("concurrent credential failures from independent IPs cannot exceed the shared email capacity", async () => {
    const first = await context(), other = await context(second);
    for (let i = 0; i < 9; i++) await login(first, address("active"), `198.51.100.${100 + i}`).expect(401);
    const results = await Promise.all([
      login(first, address("active"), "198.51.100.110"),
      login(other, address("active"), "198.51.100.111"),
      login(first, address("active"), "198.51.100.112"),
    ]);
    expect(results.map(row => row.status).sort()).toEqual([401, 429, 429]);
    expect(await count("login_failure_email")).toBe(10); expect(await count("login_failure_ip")).toBe(10);
  });
  check("a technical session persistence failure rolls back login and consumes no failure counters", async () => {
    const ctx = await context(), connect = pool.connect.bind(pool);
    const sessionsBefore = (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows;
    vi.spyOn(pool, "connect").mockImplementation(callback => {
      if (typeof callback === "function") return connect(callback);
      return connect().then(client => {
        const query = client.query.bind(client), release = client.release.bind(client);
        client.query = (sql, args) => {
          if (typeof sql === "string" && /INSERT INTO public\.http_sessions/u.test(sql)) return Promise.reject(Object.assign(new Error("Session fault"), { code: "57P03" }));
          return query(sql, args);
        };
        client.release = () => { client.query = query; client.release = release; release(); }; return client;
      });
    });
    const response = await login(ctx, address("active"), "198.51.100.120", password).expect(503);
    expect(response.headers["set-cookie"]).toBeUndefined(); expect(await counts()).toEqual([]);
    expect((await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions ORDER BY sid")).rows).toEqual(sessionsBefore);
  });
  check("IPv4 and IPv4-mapped IPv6 share the same PostgreSQL IP counter", async () => {
    const ctx = await context();
    for (let i = 0; i < 10; i++) await post(ctx, "/api/v1/users", {}, i % 2 ? "::ffff:198.51.100.130" : "198.51.100.130").expect(422);
    await register(ctx, "mapped-excess", "198.51.100.130").expect(429);
    expect(await count("registration_failure_ip")).toBe(10);
    expect((await counts()).filter(row => row.counter === "registration_failure_ip")).toHaveLength(1);
  });
  check("approved verification rejects changed fields and missing API-80 catalogue objects without changing PostgreSQL", async () => {
    const functionalTables = Object.keys(db.before.data); // Derived from the versioned functional DDL by the sandbox.
    const catalog = await readCatalog(db.owner, functionalTables);
    expect(verifyCatalog(catalog)).toMatchObject({ tables: 23, columns: 206, foreignKeys: 51 });
    for (const group of ["columns", "constraints", "indexes"]) {
      for (let index = 0; index < catalog.requestLimits[group].length; index++) {
        for (const field of Object.keys(catalog.requestLimits[group][index])) {
          const copy = structuredClone(catalog), row = copy.requestLimits[group][index], value = row[field];
          row[field] = typeof value === "boolean" ? !value : Array.isArray(value) ? [...value, "unexpected"] : String(value) + " changed";
          expect(() => verifyCatalog(copy), `${group}/${index}/${field}`).toThrow();
        }
      }
      const missing = structuredClone(catalog); missing.requestLimits[group].pop();
      expect(() => verifyCatalog(missing)).toThrow();
    }
  });
  check("application cannot reset counters, change subjects, modify DDL or read migration metadata", async () => {
    await verifyRequestLimitPrivileges(db.owner);
    for (const sql of ["DELETE FROM public.request_rate_limits", "UPDATE public.request_rate_limits SET counter='login_failure_ip' WHERE false", "UPDATE public.request_rate_limits SET subject=decode(repeat('00',32),'hex') WHERE false", "TRUNCATE public.request_rate_limits", "ALTER TABLE public.request_rate_limits ADD forbidden text", "SELECT * FROM public.schema_migrations"]) {
      await db.application.query("BEGIN");
      try { await expect(db.application.query(sql)).rejects.toMatchObject({ code: "42501" }); }
      finally { await db.application.query("ROLLBACK"); }
    }
  });
  check("a committed registration whose COMMIT acknowledgement is lost remains counted once, as explicitly approved", async () => {
    const ctx = await context(), connect = pool.connect.bind(pool); let commits = 0;
    vi.spyOn(pool, "connect").mockImplementation(callback => {
      if (typeof callback === "function") return connect(callback);
      return connect().then(client => {
        const query = client.query.bind(client), release = client.release.bind(client);
        client.query = async (sql, args) => { const result = await query(sql, args); if (sql === "COMMIT") { commits++; throw new Error("Lost acknowledgement"); } return result; };
        client.release = () => { client.query = query; client.release = release; release(); }; return client;
      });
    });
    await register(ctx, "commit-uncertain", "198.51.100.80").expect(500);
    expect(commits).toBe(1); expect(await count("registration_success_ip")).toBe(1); expect(await count("registration_failure_ip")).toBe(0);
    expect((await db.owner.query("SELECT usr_id FROM public.users WHERE usr_email=$1", [address("commit-uncertain")])).rows).toHaveLength(1);
    expect(active).toMatch(/^[1-9]\d*$/u);
  });
});
