import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import pg from "pg";
import pino from "pino";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { integrationEvidence } from "./support/integration-evidence.js";
import { resultFile } from "../db/evidence.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { IDLE_LIMIT, ABSOLUTE_LIMIT } from "../src/security/session-lifetime.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-56/57/59/75 with isolated PostgreSQL 18", () => {
  let db, pool, app, store, createApp, createSessionStore, restore, evidence, logger, logs;
  const sessions = new Set(), users = new Set(), pools = [], stores = [];
  const origin = "http://localhost:5173";
  const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
  const marker = "login-" + randomUUID();
  const password = "  contraseña ficticia 🔑  ";
  const address = label => `${marker}-${label}@example.test`;
  const check = (name, operation) => it(name, () => evidence.check(name, operation));
  const sid = cookie => decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0];
  function api(connection) {
    const persistence = createSessionStore(connection); stores.push(persistence);
    const set = persistence.set.bind(persistence);
    persistence.set = (id, value, callback) => { sessions.add(id); set(id, value, callback); };
    return { app: createApp({ sessionConfig: config, sessionPool: connection, sessionStore: persistence }), store: persistence };
  }
  async function anonymous(target = app) {
    const agent = request.agent(target);
    const response = await agent.get("/api/v1/auth/csrf").expect(200);
    return { agent, token: response.body.csrfToken, cookie: response.headers["set-cookie"][0].split(";")[0] };
  }
  const post = (context, payload = { email: address("active"), password }) => context.agent.post("/api/v1/auth/login")
    .set("Origin", origin).set("X-CSRF-Token", context.token).send(payload);
  async function authenticated() {
    const context = await anonymous();
    const response = await post(context).expect(200);
    return { ...context, response, authenticatedCookie: response.headers["set-cookie"][0].split(";")[0] };
  }
  async function sessionRow(cookie) {
    const id = sid(cookie); expect(sessions.has(id)).toBe(true);
    return (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions WHERE sid=$1", [id])).rows[0];
  }

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile("auth-postgres"), [
      ["test", new URL(import.meta.url)],
      ...["routes", "controller", "service", "validation", "repository"].map(name =>
        [name, new URL(`../src/modules/auth/auth.${name}.js`, import.meta.url)]),
      ["users", new URL("../src/modules/users/users.repository.js", import.meta.url)],
      ...["controller", "service", "validation", "mapper", "routes"].map(name =>
        ["users-" + name, new URL(`../src/modules/users/users.${name}.js`, import.meta.url)]),
      ...["passwords", "credentials.validation", "sessions", "session-lifetime", "csrf", "session-persistence"].map(name =>
        [name, new URL(`../src/security/${name}.js`, import.meta.url)]),
      ["app", new URL("../src/app.js", import.meta.url)],
      ["sandbox", new URL("./support/postgres-sandbox.js", import.meta.url)],
    ]);
    await evidence.check("preflight: empty caferacer_test, PostgreSQL 18, approved catalogue and application privileges", async () => {
      db = await new PostgresSandbox().open();
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(0);
      restore = installTestEnvironment(db.config.app);
      ({ pool } = await import("../src/db/pool.js")); pools.push(pool);
      expect((await pool.query("SELECT current_database() AS database,current_user AS role")).rows[0])
        .toEqual({ database: "caferacer_test", role: "caferacer_app" });
      ({ createApp } = await import("../src/app.js"));
      ({ createSessionStore } = await import("../src/security/sessions.js"));
      ({ logger } = await import("../src/logging/logger.js"));
      ({ app, store } = api(pool));
      for (const label of ["active", "inactive"]) {
        const context = await anonymous();
        const response = await context.agent.post("/api/v1/users").set("Origin", origin)
          .set("X-CSRF-Token", context.token).send({ name: "Eva 李", lastName: "Prueba ficticia",
            phone: "+34 (000) 123-456", email: address(label), password }).expect(201);
        users.add(response.body.id);
      }
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_email=$1", [address("inactive")]);
    });
  });
  beforeEach(async () => {
    await db.clearRequestLimits();
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
    logs = [];
    vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
  });
  afterAll(async () => {
    try {
      await Promise.all(stores.map(value => value.close()));
      await Promise.all(pools.map(value => value.end()));
      if (db?.before) {
        await db.owner.query("BEGIN");
        try {
          const { rows } = await db.owner.query("SELECT usr_id,usr_email FROM public.users WHERE usr_email=ANY($1::text[])",
            [[address("active"), address("inactive")]]);
          for (const row of rows) {
            expect(users.has(row.usr_id)).toBe(true);
            expect(row.usr_email.startsWith(marker)).toBe(true);
          }
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users]]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users]]);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
          await db.owner.query("COMMIT");
        } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
        await db.clearRequestLimits();
        evidence.run.database = await db.verifyRestored({ registeredUsers: true });
        evidence.run.technicalRowsRemaining = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
        expect(evidence.run.technicalRowsRemaining).toBe(0);
      }
    } finally { if (restore) restore(); if (db) await db.close(); evidence?.save(); }
  });

  check("valid Argon2 credentials normalize email, regenerate SID and persist only permitted identity and lifetime", async () => {
    const context = await anonymous();
    const response = await post(context, { email: ` \t${address("active").toUpperCase()}\n`, password }).expect(200);
    const cookie = response.headers["set-cookie"][0].split(";")[0];
    expect(cookie).not.toBe(context.cookie);
    expect(response.body).toEqual({ user: { id: expect.any(String), name: "Eva 李", administrativeRole: null, managedEstablishmentId: null } });
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["set-cookie"][0]).toMatch(/HttpOnly/u);
    expect(response.headers["set-cookie"][0]).toMatch(/SameSite=Lax/u);
    expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [sid(context.cookie)])).rows).toHaveLength(0);
    const persisted = await sessionRow(cookie);
    expect(Object.keys(persisted.sess).sort()).toEqual(["authenticatedAt", "cookie", "createdAt", "csrfToken", "lastActivityAt", "user"]);
    expect(persisted.sess.user).toEqual(response.body.user);
    expect(persisted.sess.csrfToken).not.toBe(context.token);
    expect(persisted.sess.authenticatedAt).toBe(persisted.sess.lastActivityAt);
    expect(Math.abs(persisted.expire.getTime() - persisted.sess.lastActivityAt - IDLE_LIMIT)).toBeLessThan(2000);
    expect(JSON.stringify(persisted.sess)).not.toContain(password);
    expect(JSON.stringify(persisted.sess)).not.toMatch(/\$argon2|password_hash/u);
  });

  check("independent pool and app recover authenticated state; passive GETs preserve expire and activity", async () => {
    const context = await authenticated();
    const secondPool = new pg.Pool(db.config.app); pools.push(secondPool);
    const second = api(secondPool);
    const before = await sessionRow(context.authenticatedCookie);
    for (let index = 0; index < 2; index++) {
      const response = await request(second.app).get("/api/v1/auth/session").set("Cookie", context.authenticatedCookie)
        .expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ authenticated: true, user: context.response.body.user });
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(await sessionRow(context.authenticatedCookie)).toEqual(before);
  });

  check("unknown email, wrong password and inactive account return identical generic 401 without identity effects", async () => {
    const context = await anonymous(), bodies = [];
    const before = (await db.snapshot()).data;
    for (const input of [{ email: address("unknown"), password }, { email: address("active"), password: password.trim() },
      { email: address("inactive"), password }]) {
      const response = await post(context, input).expect(401).expect("Content-Type", /application\/problem\+json/u);
      expect(response.headers["set-cookie"]).toBeUndefined(); bodies.push(response.body);
    }
    expect(bodies[0]).toEqual(bodies[1]); expect(bodies[1]).toEqual(bodies[2]);
    expect((await sessionRow(context.cookie)).sess.user).toBeUndefined();
    expect((await db.snapshot()).data).toEqual(before);
  });

  check("old SID and old/foreign tokens cannot authenticate or mutate; the new CSRF authorizes a subsequent login", async () => {
    const context = await authenticated();
    expect((await request(app).get("/api/v1/auth/session").set("Cookie", context.cookie).expect(200)).body)
      .toEqual({ authenticated: false, user: null });
    await request(app).post("/api/v1/auth/login").set("Origin", origin).set("Cookie", context.cookie)
      .set("X-CSRF-Token", context.token).send({ email: address("active"), password }).expect(403);
    await post(context).expect(403);
    const foreign = await anonymous();
    await context.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", foreign.token)
      .send({ email: address("active"), password }).expect(403);
    const current = (await context.agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    expect(current).not.toBe(context.token);
    await context.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", current)
      .send({ email: address("active"), password }).expect(200);
  });

  check("anonymous session inspection creates no cookie or row; public health bypasses session recovery", async () => {
    const before = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
    const load = vi.spyOn(store, "get"), sql = vi.spyOn(pool, "query");
    const response = await request(app).get("/api/v1/auth/session").expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ authenticated: false, user: null });
    expect(response.headers["set-cookie"]).toBeUndefined();
    const context = await authenticated();
    load.mockClear(); sql.mockClear();
    await context.agent.get("/api/v1/health").expect(200);
    expect(load).not.toHaveBeenCalled(); expect(sql).not.toHaveBeenCalled();
    expect((await request(app).get("/api/v1/auth/session").set("Cookie", "caferacer.sid=tampered").expect(200)).body)
      .toEqual({ authenticated: false, user: null });
    // Only the explicit authenticated() helper above created a session.
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(before + 1);
  });

  for (const mode of ["idle", "absolute"]) check(`server enforces ${mode} expiration despite a future stored cookie and expire`, async () => {
    const context = await authenticated(), data = await sessionRow(context.authenticatedCookie), now = Date.now();
    data.sess.createdAt = now - ABSOLUTE_LIMIT - 1000;
    data.sess.authenticatedAt = mode === "absolute" ? data.sess.createdAt : now - IDLE_LIMIT - 5000;
    data.sess.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    data.sess.cookie.expires = new Date(now + IDLE_LIMIT).toISOString();
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json,expire=$2 WHERE sid=$3",
      [JSON.stringify(data.sess), new Date(now + IDLE_LIMIT), data.sid]);
    const response = await context.agent.get("/api/v1/auth/session").expect(200);
    expect(response.body).toEqual({ authenticated: false, user: null });
    expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [data.sid])).rows).toHaveLength(0);
    await post(context).expect(403);
  });

  check("active session near 30 days remains authenticated but polling/CSRF never move its absolute deadline", async () => {
    const context = await authenticated(), data = await sessionRow(context.authenticatedCookie), now = Date.now();
    data.sess.createdAt = now - ABSOLUTE_LIMIT + 60000;
    data.sess.authenticatedAt = data.sess.createdAt; data.sess.lastActivityAt = now - 1000;
    data.sess.cookie.expires = new Date(now + 60000).toISOString();
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json,expire=$2 WHERE sid=$3",
      [JSON.stringify(data.sess), new Date(now + 60000), data.sid]);
    const before = await sessionRow(context.authenticatedCookie);
    expect((await context.agent.get("/api/v1/auth/session").expect(200)).body.authenticated).toBe(true);
    await context.agent.get("/api/v1/auth/csrf").expect(200);
    expect(await sessionRow(context.authenticatedCookie)).toEqual(before);
  });

  for (const change of ["inactive", "role"]) check(`rechecks ${change} state in PostgreSQL and removes the stale authenticated session`, async () => {
    const context = await authenticated();
    const sql = change === "inactive" ? "UPDATE public.users SET usr_active=false WHERE usr_email=$1"
      : "UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_email=$1";
    try {
      await db.owner.query(sql, [address("active")]);
      expect((await context.agent.get("/api/v1/auth/session").expect(200)).body).toEqual({ authenticated: false, user: null });
      expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [sid(context.authenticatedCookie)])).rows).toHaveLength(0);
    } finally {
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=NULL WHERE usr_email=$1", [address("active")]);
    }
  });

  check("CSRF and unauthorized origins reject login before functional effects; logs and responses contain no secrets", async () => {
    const context = await anonymous(), before = (await db.snapshot()).data;
    await context.agent.post("/api/v1/auth/login").set("Origin", origin).send({ email: address("active"), password }).expect(403);
    await context.agent.post("/api/v1/auth/login").set("Origin", "https://attacker.test")
      .set("X-CSRF-Token", context.token).send({ email: address("active"), password }).expect(403);
    const response = await post(context).expect(200);
    expect(logs.some(line => line.event === "http.request.completed" && line.status === 200)).toBe(true);
    expect(JSON.stringify([response.body, logs])).not.toContain(password);
    expect(JSON.stringify([response.body, logs])).not.toMatch(/\$argon2|usr_password_hash|PGPASSWORD/u);
    expect((await db.snapshot()).data).toEqual(before);
  });

  check("controlled persistence failure returns a safe error without retrying or reporting a successful login", async () => {
    const context = await anonymous();
    const save = vi.spyOn(authRepository, "insertAuthenticatedSession").mockRejectedValueOnce(Object.assign(new Error("private database marker"), { code: "57P03" }));
    const response = await post(context).expect(503).expect("Content-Type", /application\/problem\+json/u);
    expect(response.headers["set-cookie"]).toBeUndefined(); expect(save).toHaveBeenCalledOnce();
    expect(JSON.stringify(response.body)).not.toContain("private database marker");
    expect((await context.agent.get("/api/v1/auth/session").expect(200)).body).toEqual({ authenticated: false, user: null });
  });

  async function readyToLogout() {
    const context = await authenticated();
    context.token = (await context.agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
    return context;
  }
  const logout = context => context.agent.post("/api/v1/auth/logout").set("Origin", origin).set("X-CSRF-Token", context.token);

  check("logout deletes the PostgreSQL row, clears the local cookie and returns only 204; the old cookie cannot recover identity", async () => {
    const context = await readyToLogout(), before = (await db.snapshot()).data;
    expect(await sessionRow(context.authenticatedCookie)).toBeDefined();
    const response = await logout(context).expect(204).expect("Cache-Control", "no-store");
    expect(response.text).toBe(""); expect(response.headers["content-type"]).toBeUndefined();
    const removed = response.headers["set-cookie"][0];
    expect(removed).toMatch(/^caferacer\.sid=;/u);
    expect(removed).toContain("Expires=Thu, 01 Jan 1970");
    expect(removed).toContain("Path=/"); expect(removed).toContain("HttpOnly"); expect(removed).toContain("SameSite=Lax");
    expect(removed).not.toMatch(/Domain=|Max-Age=|; Secure/u);
    expect(await sessionRow(context.authenticatedCookie)).toBeUndefined();
    const recovered = await request(app).get("/api/v1/auth/session").set("Cookie", context.authenticatedCookie).expect(200);
    expect(recovered.body).toEqual({ authenticated: false, user: null });
    await request(app).post("/api/v1/auth/logout").set("Origin", origin).set("Cookie", context.authenticatedCookie)
      .set("X-CSRF-Token", context.token).expect(403);
    expect((await db.snapshot()).data).toEqual(before);
  });

  check("logout leaves another independently authenticated session of the same user intact", async () => {
    const first = await readyToLogout(), second = await authenticated();
    const preserved = await sessionRow(second.authenticatedCookie);
    await logout(first).expect(204);
    expect(await sessionRow(first.authenticatedCookie)).toBeUndefined();
    const response = await second.agent.get("/api/v1/auth/session").expect(200);
    expect(response.body).toEqual({ authenticated: true, user: second.response.body.user });
    expect(await sessionRow(second.authenticatedCookie)).toEqual(preserved);
  });

  check("rejected logout CSRF or origins leave the exact PostgreSQL session and all functional data unchanged", async () => {
    const context = await readyToLogout(), foreign = await anonymous();
    const preserved = await sessionRow(context.authenticatedCookie), before = (await db.snapshot()).data;
    const destroy = vi.spyOn(store, "destroy"), sql = vi.spyOn(pool, "query");
    for (const token of [undefined, "incorrect", foreign.token]) {
      const call = context.agent.post("/api/v1/auth/logout").set("Origin", origin);
      if (token) call.set("X-CSRF-Token", token);
      await call.expect(403).expect("Content-Type", /application\/problem\+json/u);
    }
    for (const unauthorized of [undefined, "https://attacker.test"]) {
      const call = context.agent.post("/api/v1/auth/logout").set("X-CSRF-Token", context.token);
      if (unauthorized) call.set("Origin", unauthorized);
      await call.expect(403);
    }
    expect(destroy).not.toHaveBeenCalled();
    expect(sql.mock.calls.some(([query]) => String(query).includes("FROM public.users"))).toBe(false);
    expect(await sessionRow(context.authenticatedCookie)).toEqual(preserved);
    expect((await db.snapshot()).data).toEqual(before);
  });

  check("anonymous logout with valid CSRF returns 401, while missing context/token returns 403 without deleting any session", async () => {
    const context = await anonymous(), preserved = await sessionRow(context.cookie);
    const destroy = vi.spyOn(store, "destroy");
    const response = await logout(context).expect(401).expect("Content-Type", /application\/problem\+json/u);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["set-cookie"]).toBeUndefined();
    await request(app).post("/api/v1/auth/logout").set("Origin", origin).expect(403);
    expect(destroy).not.toHaveBeenCalled(); expect(await sessionRow(context.cookie)).toEqual(preserved);
  });

  for (const mode of ["idle", "absolute"]) check(`logout cannot use a ${mode}-expired PostgreSQL session or its previous token`, async () => {
    const context = await readyToLogout(), data = await sessionRow(context.authenticatedCookie), now = Date.now();
    data.sess.createdAt = now - ABSOLUTE_LIMIT - 1000;
    data.sess.authenticatedAt = mode === "absolute" ? data.sess.createdAt : now - IDLE_LIMIT - 5000;
    data.sess.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    data.sess.cookie.expires = new Date(now + IDLE_LIMIT).toISOString();
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json,expire=$2 WHERE sid=$3",
      [JSON.stringify(data.sess), new Date(now + IDLE_LIMIT), data.sid]);
    await logout(context).expect(403);
    expect(await sessionRow(context.authenticatedCookie)).toBeUndefined();
    context.token = (await context.agent.get("/api/v1/auth/csrf")).body.csrfToken;
    await logout(context).expect(401);
  });

  for (const deleted of [false, true]) check(`controlled logout store failure ${deleted ? "after actual PostgreSQL deletion" : "before deletion"} never reports success or retries`, async () => {
    const context = await readyToLogout();
    const original = store.destroy.bind(store);
    const failure = () => Object.assign(new Error("private logout persistence marker"), { code: "57P03" });
    const destroy = vi.spyOn(store, "destroy").mockImplementationOnce((id, callback) => {
      if (!deleted) return callback(failure());
      // Real DELETE followed by an injected lost acknowledgement; this is not a real outage.
      original(id, error => callback(error ?? failure()));
    });
    const response = await logout(context).expect(503).expect("Content-Type", /application\/problem\+json/u);
    expect(response.headers["set-cookie"]).toBeUndefined(); expect(destroy).toHaveBeenCalledOnce();
    expect(JSON.stringify([response.body, logs])).not.toContain("private logout persistence marker");
    expect(Boolean(await sessionRow(context.authenticatedCookie))).toBe(!deleted);
    expect((await context.agent.get("/api/v1/auth/session").expect(200)).body.authenticated).toBe(!deleted);
  });

  async function profileContext(label = "active") {
    const context = await anonymous();
    const response = await post(context, { email: address(label), password }).expect(200);
    context.token = (await context.agent.get("/api/v1/auth/csrf")).body.csrfToken;
    context.authenticatedCookie = response.headers["set-cookie"][0].split(";")[0];
    context.userId = response.body.user.id;
    return context;
  }
  const patchProfile = (context, data) => context.agent.patch("/api/v1/users/me")
    .set("Origin", origin).set("X-CSRF-Token", context.token).send(data);

  check("API-62 returns only the real owner's five profile fields, without credentials or activity renewal", async () => {
    const context = await profileContext(), before = await sessionRow(context.authenticatedCookie);
    const response = await context.agent.get("/api/v1/users/me").expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ id: context.userId, name: "Eva 李", lastName: "Prueba ficticia", phone: "+34 (000) 123-456", email: address("active") });
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await sessionRow(context.authenticatedCookie)).toEqual(before);
    expect((await context.agent.get("/API/V1/USERS/ME/").expect(200)).body).toEqual(response.body);
    expect(JSON.stringify([response.body, logs])).not.toMatch(/\$argon2|usr_password_hash|PGPASSWORD/u);
  });

  check("API-63 persists partial names/phone, synchronizes session name and renews idle activity in one transaction", async () => {
    const context = await profileContext(), data = await sessionRow(context.authenticatedCookie), now = Date.now();
    data.sess.createdAt = now - 10 * 86400000; data.sess.authenticatedAt = data.sess.createdAt;
    data.sess.lastActivityAt = now - 3 * 86400000;
    data.sess.cookie.expires = new Date(data.sess.lastActivityAt + IDLE_LIMIT).toISOString();
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json,expire=to_timestamp($2) WHERE sid=$3",
      [JSON.stringify(data.sess), Math.ceil(new Date(data.sess.cookie.expires).getTime() / 1000), data.sid]);
    const response = await patchProfile(context, { name: "Nombre actualizado 李" }).expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ id: context.userId, name: "Nombre actualizado 李", lastName: "Prueba ficticia", phone: "+34 (000) 123-456", email: address("active") });
    expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
    const renewed = await sessionRow(context.authenticatedCookie);
    expect(renewed.sess.user.name).toBe(response.body.name); expect(renewed.sess.csrfToken).toBe(context.token);
    expect(renewed.sess.lastActivityAt).toBeGreaterThan(now - 1000);
    expect(renewed.sess.authenticatedAt).toBe(data.sess.authenticatedAt);
    expect(renewed.expire.getTime()).toBeGreaterThan(new Date(data.sess.cookie.expires).getTime());
    expect((await context.agent.get("/api/v1/auth/session").expect(200)).body.user.name).toBe(response.body.name);
    await patchProfile(context, { lastName: "Apellidos nuevos" }).expect(200);
    const phone = await patchProfile(context, { phone: "+34 (000) 999-001" }).expect(200);
    expect(phone.body).toMatchObject({ name: response.body.name, lastName: "Apellidos nuevos", phone: "+34 (000) 999-001", email: address("active") });
    const passive = await sessionRow(context.authenticatedCookie);
    await context.agent.get("/api/v1/users/me").expect(200);
    expect(await sessionRow(context.authenticatedCookie)).toEqual(passive);
  });

  check("API-64 rejects every forbidden/invalid field and foreign id selector without changing profile or activity", async () => {
    const context = await profileContext();
    const before = (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [context.userId])).rows[0];
    const session = await sessionRow(context.authenticatedCookie);
    for (const data of [{}, { name: null }, { lastName: " \t" }, { phone: 34 }, { phone: "bad\0" }, { id: "other" },
      { email: address("inactive") }, { password: "not-allowed" }, { administrativeRole: "general_administrator" },
      { active: false }, { managedEstablishmentId: "1" }, { membership: true }, { balance: 1 }]) {
      const response = await patchProfile(context, data).expect(422).expect("Content-Type", /application\/problem\+json/u);
      expect(Array.isArray(response.body.errors)).toBe(true);
    }
    await context.agent.get("/api/v1/users/me?id=2").expect(400);
    await context.agent.patch("/api/v1/users/me?id=2").set("Origin", origin).set("X-CSRF-Token", context.token).send({ name: "Forbidden selector" }).expect(400);
    expect((await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [context.userId])).rows[0]).toEqual(before);
    expect(await sessionRow(context.authenticatedCookie)).toEqual(session);
  });

  check("profile access isolates two independently authenticated users; PATCH never accepts another owner's id", async () => {
    await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_email=$1", [address("inactive")]);
    try {
      const first = await profileContext(), second = await profileContext("inactive");
      const otherBefore = await second.agent.get("/api/v1/users/me").expect(200);
      const current = await patchProfile(first, { name: "Titular A aislado" }).expect(200);
      expect(current.body.id).toBe(first.userId); expect(current.body.id).not.toBe(second.userId);
      const other = await second.agent.get("/api/v1/users/me").expect(200);
      expect(other.body).toEqual(otherBefore.body);
      await patchProfile(first, { id: second.userId, name: "Intento de reasignación" }).expect(422);
      expect((await second.agent.get("/api/v1/users/me").expect(200)).body).toEqual(otherBefore.body);
    } finally { await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_email=$1", [address("inactive")]); }
  });

  check("profile mutation rejects absent, wrong or foreign CSRF and unauthorized origins without effects", async () => {
    const context = await profileContext(), foreign = await anonymous();
    const before = (await db.snapshot()).data, session = await sessionRow(context.authenticatedCookie);
    for (const csrf of [undefined, "invalid", foreign.token]) {
      const call = context.agent.patch("/api/v1/users/me").set("Origin", origin).send({ name: "Rejected" });
      if (csrf) call.set("X-CSRF-Token", csrf); await call.expect(403);
    }
    await context.agent.patch("/api/v1/users/me").set("Origin", "https://attacker.test").set("X-CSRF-Token", context.token).send({ name: "Rejected" }).expect(403);
    expect((await db.snapshot()).data).toEqual(before); expect(await sessionRow(context.authenticatedCookie)).toEqual(session);
  });

  check("profile endpoints deny anonymous or subsequently deactivated owners without disclosing other users", async () => {
    const visitor = await anonymous();
    await visitor.agent.get("/api/v1/users/me").expect(401);
    await patchProfile(visitor, { name: "Anonymous" }).expect(401);
    const context = await profileContext();
    try {
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [context.userId]);
      await context.agent.get("/api/v1/users/me").expect(401);
      await patchProfile(context, { name: "Inactive" }).expect(401);
    } finally { await db.owner.query("UPDATE public.users SET usr_active=true WHERE usr_id=$1", [context.userId]); }
  });

  check("profile SQL rejects a previously valid session after its administrative context changes", async () => {
    const context = await profileContext();
    try {
      await db.owner.query("UPDATE public.users SET usr_administrative_role='general_administrator' WHERE usr_id=$1", [context.userId]);
      await context.agent.get("/api/v1/users/me").expect(401);
      await patchProfile(context, { name: "Stale context" }).expect(401);
    } finally { await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL WHERE usr_id=$1", [context.userId]); }
  });

  for (const mode of ["idle", "absolute"]) check(`profile lookup and PATCH deny ${mode}-expired authentication despite future database expire`, async () => {
    const context = await profileContext(), data = await sessionRow(context.authenticatedCookie), now = Date.now();
    data.sess.createdAt = now - ABSOLUTE_LIMIT - 1000;
    data.sess.authenticatedAt = mode === "absolute" ? data.sess.createdAt : now - IDLE_LIMIT - 5000;
    data.sess.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json,expire=to_timestamp($2) WHERE sid=$3",
      [JSON.stringify(data.sess), Math.ceil((now + IDLE_LIMIT) / 1000), data.sid]);
    await context.agent.get("/api/v1/users/me").expect(401);
    await patchProfile(context, { name: "Expired" }).expect(403);
    expect(await sessionRow(context.authenticatedCookie)).toBeUndefined();
  });

  check("successful PATCH clamps stored expiry and the renewed cookie at the existing 30-day absolute deadline", async () => {
    const context = await profileContext(), data = await sessionRow(context.authenticatedCookie), now = Date.now();
    data.sess.createdAt = now - ABSOLUTE_LIMIT + 60000; data.sess.authenticatedAt = data.sess.createdAt;
    data.sess.lastActivityAt = now - 2000; const absolute = data.sess.authenticatedAt + ABSOLUTE_LIMIT;
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json,expire=to_timestamp($2) WHERE sid=$3",
      [JSON.stringify(data.sess), Math.ceil(absolute / 1000), data.sid]);
    const response = await patchProfile(context, { name: "Límite absoluto" }).expect(200);
    const updated = await sessionRow(context.authenticatedCookie);
    expect(updated.sess.authenticatedAt).toBe(data.sess.authenticatedAt);
    expect(updated.sess.lastActivityAt).toBeGreaterThan(now - 1000);
    expect(new Date(updated.sess.cookie.expires).getTime()).toBeLessThanOrEqual(absolute);
    expect(updated.expire.getTime()).toBeLessThanOrEqual(absolute + 1000);
    const expires = response.headers["set-cookie"][0].match(/Expires=([^;]+)/u)[1];
    expect(new Date(expires).getTime()).toBeLessThanOrEqual(absolute + 1000);
  });

  check("controlled session SQL failure rolls back the real profile UPDATE and never returns success or leaks driver details", async () => {
    const context = await profileContext(), before = (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [context.userId])).rows[0];
    const technical = await sessionRow(context.authenticatedCookie);
    vi.spyOn(usersRepository, "updateProfileSession").mockRejectedValueOnce(Object.assign(new Error("private profile persistence marker"), { code: "57P03" }));
    const response = await patchProfile(context, { name: "Must roll back" }).expect(503);
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect((await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [context.userId])).rows[0]).toEqual(before);
    expect(await sessionRow(context.authenticatedCookie)).toEqual(technical);
    expect(JSON.stringify([response.body, logs])).not.toContain("private profile persistence marker");
  });

  check("a real logout scheduled between profile UPDATE and session persistence wins without resurrecting the SID or committing profile edits", async () => {
    const context = await profileContext(), before = (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [context.userId])).rows[0];
    const original = usersRepository.updateProfileSession;
    vi.spyOn(usersRepository, "updateProfileSession").mockImplementationOnce(async (client, id, value) => {
      await request(app).post("/api/v1/auth/logout").set("Origin", origin).set("Cookie", context.authenticatedCookie)
        .set("X-CSRF-Token", context.token).expect(204);
      return original(client, id, value);
    });
    const response = await patchProfile(context, { name: "Must not outlive logout" }).expect(401);
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await sessionRow(context.authenticatedCookie)).toBeUndefined();
    expect((await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [context.userId])).rows[0]).toEqual(before);
    expect((await request(app).get("/api/v1/auth/session").set("Cookie", context.authenticatedCookie).expect(200)).body)
      .toEqual({ authenticated: false, user: null });
  });
});
