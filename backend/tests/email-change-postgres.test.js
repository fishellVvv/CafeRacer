import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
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

const path = "/api/v1/users/me/email-change", origin = "http://localhost:5173";
const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
const password = "  contraseña ficticia 🔑  ";
const gate = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const sid = cookie => decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0];

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-65/67/76 email changes with isolated PostgreSQL 18", () => {
  let db, pool, app, store, restore, evidence, logger, logs;
  const users = new Set(), sessions = new Set();
  const marker = "email-change-" + randomUUID();
  const address = label => `${marker}-${label}@example.test`;
  const check = (name, operation) => it(name, () => evidence.check(name, operation), 15000);
  async function anonymous() {
    const agent = request.agent(app), response = await agent.get("/api/v1/auth/csrf").expect(200);
    const cookie = response.headers["set-cookie"][0].split(";")[0]; sessions.add(sid(cookie));
    return { agent, token: response.body.csrfToken, cookie };
  }
  async function fixture(label) {
    const context = await anonymous(), email = address(label);
    const response = await context.agent.post("/api/v1/users").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ name: "Eva ficticia 李", lastName: "Prueba", phone: "+34 (000) 123-456", email, password }).expect(201);
    users.add(response.body.id); return { id: response.body.id, email };
  }
  async function login(user) {
    const context = await anonymous();
    const response = await context.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ email: user.email, password }).expect(200);
    const cookie = response.headers["set-cookie"][0].split(";")[0]; sessions.add(sid(cookie));
    return { ...context, cookie, user, token: (await context.agent.get("/api/v1/auth/csrf")).body.csrfToken };
  }
  const change = (context, email, currentPassword = password) => context.agent.post(path).set("Origin", origin)
    .set("X-CSRF-Token", context.token).send({ currentPassword, newEmail: email });
  const row = async user => (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [user.id])).rows[0];
  const sessionRows = async user => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions WHERE sess->'user'->>'id'=$1 ORDER BY sid", [user.id])).rows;
  const anonymousCookie = async (cookie, { regenerated = false } = {}) => {
    const response = await request(app).get("/api/v1/auth/session").set("Cookie", cookie).expect(200);
    expect(response.body).toEqual({ authenticated: false, user: null });
    if (regenerated && response.headers["set-cookie"]) sessions.add(sid(response.headers["set-cookie"][0].split(";")[0]));
    else expect(response.headers["set-cookie"]).toBeUndefined();
  };
  async function blocked(client) {
    const { rows: [pid] } = await client.query("SELECT pg_backend_pid() AS id");
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const result = await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid.id]);
      if (result.rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile("email-change-postgres"), [
      ["test", new URL(import.meta.url)],
      ...["controller", "service", "repository", "validation", "routes", "mapper"].map(name =>
        ["users-" + name, new URL(`../src/modules/users/users.${name}.js`, import.meta.url)]),
      ...["controller", "service", "repository"].map(name => ["auth-" + name, new URL(`../src/modules/auth/auth.${name}.js`, import.meta.url)]),
      ...["passwords", "session-persistence", "sessions", "session-lifetime", "csrf"].map(name => [name, new URL(`../src/security/${name}.js`, import.meta.url)]),
      ["sandbox", new URL("./support/postgres-sandbox.js", import.meta.url)],
    ]);
    await evidence.check("preflight: empty caferacer_test, approved catalogue and unchanged application privileges", async () => {
      db = await new PostgresSandbox().open();
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(0);
      restore = installTestEnvironment(db.config.app);
      ({ pool } = await import("../src/db/pool.js"));
      ({ logger } = await import("../src/logging/logger.js"));
      const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
      store = createSessionStore(pool);
      const set = store.set.bind(store);
      store.set = (id, value, done) => { sessions.add(id); set(id, value, done); };
      app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    });
  });
  beforeEach(async () => {
    await db.clearRequestLimits();
    logs = []; vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
  });
  afterAll(async () => {
    try {
      if (store) await store.close(); if (pool) await pool.end();
      if (db?.before) {
        await db.owner.query("BEGIN");
        try {
          const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users]])).rows;
          for (const record of owned) expect(record.usr_email.toLowerCase().startsWith(marker)).toBe(true);
          await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[]) OR sess->'user'->>'id'=ANY($2::text[])", [[...sessions], [...users]]);
          await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_usr_id=ANY($1::bigint[])", [[...users]]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users]]);
          await db.owner.query("COMMIT");
        } catch (error) { await db.owner.query("ROLLBACK"); throw error; }
        await db.clearRequestLimits();
        evidence.run.database = await db.verifyRestored({ registeredUsers: true });
        evidence.run.technicalRowsRemaining = (await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n;
        expect(evidence.run.technicalRowsRemaining).toBe(0);
      }
    } finally { if (restore) restore(); if (db) await db.close(); evidence?.save(); }
  });

  check("commits normalized email and all-session invalidation, clears cookie, preserves unrelated/anonymous sessions and permits a fresh login", async () => {
    const user = await fixture("success"), other = await fixture("unrelated");
    const first = await login(user), second = await login(user), stranger = await login(other), visitor = await anonymous();
    const before = await row(user), foreign = await sessionRows(other);
    const response = await change(first, ` \t${address("New.Email+Tag")}\n `).expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ id: user.id, name: before.usr_name, lastName: before.usr_last_name, phone: before.usr_phone, email: address("New.Email+Tag") });
    expect(response.headers["set-cookie"][0]).toMatch(/^caferacer\.sid=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax/u);
    expect((await row(user)).usr_password_hash).toBe(before.usr_password_hash);
    expect(await sessionRows(user)).toEqual([]); expect(await sessionRows(other)).toEqual(foreign);
    expect((await db.owner.query("SELECT sess FROM public.http_sessions WHERE sid=$1", [sid(visitor.cookie)])).rows).toHaveLength(1);
    await anonymousCookie(first.cookie); await anonymousCookie(second.cookie);
    expect((await stranger.agent.get("/api/v1/auth/session")).body.authenticated).toBe(true);
    const newSession = await login({ ...user, email: address("new.email+tag").toUpperCase() });
    expect((await newSession.agent.get("/api/v1/users/me")).body.email).toBe(address("New.Email+Tag"));
    const old = await anonymous();
    await old.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", old.token).send({ email: user.email, password }).expect(401);
    expect(JSON.stringify([response.body, logs])).not.toContain(password);
    expect(JSON.stringify([response.body, logs])).not.toMatch(/\$argon2|usr_password_hash|csrfToken|caferacer\.sid/u);
  });

  check("wrong password and normalized duplicate email leave both account and all sessions unchanged", async () => {
    const user = await fixture("rejected"), duplicate = await fixture("duplicate"), first = await login(user);
    await login(user); const before = await row(user), technical = await sessionRows(user);
    const bad = await change(first, address("unused"), "contraseña equivocada").expect(403);
    const conflict = await change(first, ` ${duplicate.email.toUpperCase()} `).expect(409);
    for (const response of [bad, conflict]) {
      expect(response.headers["content-type"]).toMatch(/application\/problem\+json/u);
      expect(response.headers["set-cookie"]).toBeUndefined(); expect(response.headers["cache-control"]).toBe("no-store");
    }
    expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
  });

  check("strict validation, CSRF and origin failures do not modify credentials or invalidate sessions", async () => {
    const user = await fixture("validation"), context = await login(user), foreign = await anonymous();
    const before = await row(user), technical = await sessionRows(user);
    for (const token of [undefined, "wrong", foreign.token]) {
      const call = context.agent.post(path).set("Origin", origin).send({ currentPassword: password, newEmail: address("blocked") });
      if (token) call.set("X-CSRF-Token", token); await call.expect(403);
    }
    await context.agent.post(path).set("Origin", "https://attacker.test").set("X-CSRF-Token", context.token)
      .send({ currentPassword: password, newEmail: address("blocked") }).expect(403);
    await context.agent.post(path).set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ currentPassword: password, newEmail: address("blocked"), id: user.id }).expect(422);
    expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
  });

  check("inactive account and changed administrative context cannot edit email even with a valid stored session", async () => {
    const user = await fixture("inactive"), context = await login(user), before = await row(user);
    for (const sql of ["usr_active=false", "usr_administrative_role='general_administrator'"]) {
      await db.owner.query(`UPDATE public.users SET ${sql} WHERE usr_id=$1`, [user.id]);
      const technical = await sessionRows(user);
      await change(context, address("forbidden")).expect(401); expect(await sessionRows(user)).toEqual(technical);
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=NULL WHERE usr_id=$1", [user.id]);
    }
    expect(await row(user)).toEqual(before);
  });

  for (const mode of ["idle", "absolute"]) check(`${mode} expiry rejects the mutation before credential effects despite a still-valid cookie`, async () => {
    const user = await fixture("expired-" + mode), context = await login(user), before = await row(user);
    const data = (await sessionRows(user))[0].sess, now = Date.now();
    data.createdAt = now - ABSOLUTE_LIMIT - 5000;
    data.authenticatedAt = mode === "absolute" ? data.createdAt : now - IDLE_LIMIT - 5000;
    data.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json WHERE sid=$2", [JSON.stringify(data), sid(context.cookie)]);
    await change(context, address("expired-new-" + mode)).expect(403);
    expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual([]); await anonymousCookie(context.cookie);
  });

  check("revalidates stored session lifetime after user-row coordination rather than trusting the loaded HTTP session", async () => {
    const user = await fixture("expired-after-load"), context = await login(user), before = await row(user);
    const original = usersRepository.lockOwnSession;
    vi.spyOn(usersRepository, "lockOwnSession").mockImplementationOnce(async (...args) => {
      const data = (await sessionRows(user))[0].sess, now = Date.now();
      data.createdAt = now - IDLE_LIMIT - 5000; data.authenticatedAt = data.createdAt; data.lastActivityAt = now - IDLE_LIMIT - 1000;
      await db.owner.query("UPDATE public.http_sessions SET sess=$1::json WHERE sid=$2", [JSON.stringify(data), sid(context.cookie)]);
      return original(...args);
    });
    await change(context, address("expired-after-load-new")).expect(401); expect(await row(user)).toEqual(before);
    await anonymousCookie(context.cookie, { regenerated: true });
  });

  for (const afterDelete of [false, true]) check(`failure ${afterDelete ? "after" : "before"} session deletion rolls back real email/session SQL without implicit saves`, async () => {
    const user = await fixture("rollback-" + afterDelete), first = await login(user); await login(user);
    const before = await row(user), technical = await sessionRows(user), original = usersRepository.deleteUserSessions;
    vi.spyOn(usersRepository, "deleteUserSessions").mockImplementationOnce(async (client, id) => {
      if (afterDelete) await original(client, id);
      throw Object.assign(new Error("private persistence marker"), { code: "57P03" });
    });
    const response = await change(first, address("rolled-back-" + afterDelete)).expect(503);
    expect(response.headers["set-cookie"]).toBeUndefined(); expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
    expect(JSON.stringify([response.body, logs])).not.toMatch(/private persistence marker|\$argon2/u);
  });

  for (const committed of [false, true]) check(`COMMIT acknowledgement failure (${committed ? "committed" : "not committed"}) never causes a retry or session resurrection`, async () => {
    const user = await fixture("commit-" + committed), context = await login(user), before = await row(user), technical = await sessionRows(user);
    const connect = pool.connect.bind(pool); let commits = 0;
    vi.spyOn(pool, "connect").mockImplementation(callback => {
      // PgStore's pool.query uses connect(callback); only intercept the service's checkout.
      if (typeof callback === "function") return connect(callback);
      return connect().then(client => {
        const query = client.query.bind(client), release = client.release.bind(client);
        client.query = async (sql, values) => {
          if (sql === "COMMIT") {
            commits++; if (committed) await query(sql);
            throw Object.assign(new Error("private commit acknowledgement marker"), { code: "ECONNRESET" });
          }
          return query(sql, values);
        };
        client.release = () => { client.query = query; client.release = release; release(); };
        return client;
      });
    });
    const response = await change(context, address("commit-new-" + committed)).expect(500);
    expect(commits).toBe(1); expect(response.headers["set-cookie"]).toBeUndefined();
    expect(JSON.stringify([response.body, logs])).not.toContain("private commit acknowledgement marker");
    if (committed) {
      expect((await row(user)).usr_email).toBe(address("commit-new-true")); expect(await sessionRows(user)).toEqual([]);
      await anonymousCookie(context.cookie);
    } else { expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical); }
  });

  check("same-user concurrent changes yield one success and one invalidated session, without partial updates", async () => {
    const user = await fixture("same-user"), first = await login(user), second = await login(user);
    // Both HTTP requests must pass CSRF before either invalidates their stored sessions.
    const lock = usersRepository.lockOwnCredentials, ready = gate(); let entered = 0;
    vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementation(async (...args) => {
      if (++entered === 2) ready.resolve();
      await ready.promise; return lock(...args);
    });
    const results = await Promise.all([change(first, address("same-one")), change(second, address("same-two"))]);
    expect(entered).toBe(2);
    expect(results.map(result => result.status).sort()).toEqual([200, 401]);
    expect((await row(user)).usr_email).toBe(results.find(result => result.status === 200).body.email);
    expect(await sessionRows(user)).toEqual([]); await anonymousCookie(first.cookie); await anonymousCookie(second.cookie);
    await change(second, address("same-replay")).expect(403);
  });

  check("concurrent different users targeting the same normalized email are arbitrated by PostgreSQL uniqueness", async () => {
    const one = await fixture("unique-one"), two = await fixture("unique-two"), first = await login(one), second = await login(two);
    const original = usersRepository.updateOwnEmail, held = gate(), release = gate(), attempted = gate();
    vi.spyOn(usersRepository, "updateOwnEmail").mockImplementation(async (client, id, email) => {
      if (id === one.id) { const result = await original(client, id, email); held.resolve(); await release.promise; return result; }
      const { rows: [pid] } = await client.query("SELECT pg_backend_pid() AS id");
      attempted.resolve(pid.id); return original(client, id, email);
    });
    const winner = change(first, address("unique-target")).then(value => value); await held.promise;
    const loser = change(second, ` ${address("unique-target").toUpperCase()} `).then(value => value);
    try {
      const pid = await attempted.promise, deadline = Date.now() + 3000; let waiting = false;
      while (Date.now() < deadline && !waiting) {
        waiting = (await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting;
        if (!waiting) await new Promise(resolve => setTimeout(resolve, 10));
      }
      expect(waiting).toBe(true);
    } finally { release.resolve(); }
    expect((await winner).status).toBe(200); expect((await loser).status).toBe(409);
    expect((await row(two)).usr_email).toBe(two.email); expect(await sessionRows(two)).toHaveLength(1);
    expect(await sessionRows(one)).toHaveLength(0);
  });

  check("a login verified before email change cannot persist afterward using the old email", async () => {
    const user = await fixture("late-login"), context = await login(user), visitor = await anonymous();
    const original = authRepository.lockLoginUser, verified = gate(), release = gate();
    vi.spyOn(authRepository, "lockLoginUser").mockImplementationOnce(async (...args) => {
      verified.resolve(); await release.promise; return original(...args);
    });
    const pending = visitor.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", visitor.token)
      .send({ email: user.email, password }).then(value => value);
    await verified.promise;
    try { await change(context, address("late-login-new")).expect(200); }
    finally { release.resolve(); }
    const response = await pending; expect(response.status).toBe(401); expect(response.headers["set-cookie"]).toBeUndefined();
    expect(await sessionRows(user)).toEqual([]);
  });

  check("email change waits for an in-flight login transaction and invalidates its newly persisted session too", async () => {
    const user = await fixture("early-login"), context = await login(user), visitor = await anonymous();
    const originalInsert = authRepository.insertAuthenticatedSession, originalLock = usersRepository.lockOwnCredentials;
    const implicitSave = vi.spyOn(store, "set"), implicitDestroy = vi.spyOn(store, "destroy");
    const held = gate(), release = gate(), attempted = gate();
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementationOnce(async (...args) => {
      await originalInsert(...args); held.resolve(); await release.promise;
    });
    const pending = visitor.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", visitor.token)
      .send({ email: user.email, password }).then(value => value); await held.promise;
    vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementationOnce(async (client, owner) => {
      const wait = blocked(client); const result = originalLock(client, owner); attempted.resolve(wait); return result;
    });
    const changing = change(context, address("early-login-new")).then(value => value);
    try { await attempted.promise; } finally { release.resolve(); }
    const response = await pending; expect(response.status).toBe(200);
    sessions.add(sid(response.headers["set-cookie"][0].split(";")[0]));
    expect((await changing).status).toBe(200); expect(await sessionRows(user)).toEqual([]);
    expect(implicitSave).not.toHaveBeenCalled(); expect(implicitDestroy).not.toHaveBeenCalled();
    await anonymousCookie(response.headers["set-cookie"][0].split(";")[0]);
  });

  check("a loaded profile PATCH after invalidation cannot UPSERT the deleted SID or commit its personal edits", async () => {
    const user = await fixture("late-profile"), context = await login(user), before = await row(user);
    const original = usersRepository.updateOwnProfile, loaded = gate(), release = gate();
    vi.spyOn(usersRepository, "updateOwnProfile").mockImplementationOnce(async (...args) => {
      loaded.resolve(); await release.promise; return original(...args);
    });
    const pending = context.agent.patch("/api/v1/users/me").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ name: "Must not survive" }).then(value => value); await loaded.promise;
    try { await change(context, address("late-profile-new")).expect(200); }
    finally { release.resolve(); }
    const response = await pending; expect(response.status).toBe(401); expect(response.headers["set-cookie"]).toBeUndefined();
    expect((await row(user)).usr_name).toBe(before.usr_name); expect(await sessionRows(user)).toEqual([]);
  });

  check("email change waits for an earlier profile transaction and removes its updated session without losing the confirmed profile edit", async () => {
    const user = await fixture("early-profile"), context = await login(user);
    const originalSave = usersRepository.updateProfileSession, originalLock = usersRepository.lockOwnCredentials;
    const held = gate(), release = gate(), attempted = gate();
    vi.spyOn(usersRepository, "updateProfileSession").mockImplementationOnce(async (...args) => {
      const result = await originalSave(...args); held.resolve(); await release.promise; return result;
    });
    const patch = context.agent.patch("/api/v1/users/me").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ name: "Perfil confirmado" }).then(value => value); await held.promise;
    vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementationOnce(async (client, owner) => {
      const wait = blocked(client), result = originalLock(client, owner); attempted.resolve(wait); return result;
    });
    const changing = change(context, address("early-profile-new")).then(value => value);
    try { await attempted.promise; } finally { release.resolve(); }
    expect((await patch).status).toBe(200); expect((await changing).status).toBe(200);
    expect((await row(user)).usr_name).toBe("Perfil confirmado"); expect(await sessionRows(user)).toEqual([]);
    await anonymousCookie(context.cookie);
  });

  check("a logout winning before locked-session revalidation prevents the email change without recreating its SID", async () => {
    const user = await fixture("logout"), context = await login(user), before = await row(user);
    const original = usersRepository.lockOwnSession, loaded = gate(), release = gate();
    vi.spyOn(usersRepository, "lockOwnSession").mockImplementationOnce(async (...args) => {
      loaded.resolve(); await release.promise; return original(...args);
    });
    const pending = change(context, address("logout-new")).then(value => value); await loaded.promise;
    try {
      await request(app).post("/api/v1/auth/logout").set("Origin", origin).set("Cookie", context.cookie).set("X-CSRF-Token", context.token).expect(204);
    } finally { release.resolve(); }
    expect((await pending).status).toBe(401); expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual([]);
  });

  check("production cookie removal under a trusted HTTPS proxy also invalidates a session recovered by an independent store", async () => {
    const user = await fixture("production"), local = await login(user);
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    const independentStore = createSessionStore(db.application);
    const settings = sessionConfiguration({ NODE_ENV: "production", SESSION_SECRET: config.secret,
      APP_ORIGIN: "https://caferacer.test", TRUST_PROXY: "127.0.0.1,::1" });
    const production = createApp({ sessionConfig: settings, sessionStore: independentStore });
    try {
      const csrf = await request(production).get("/api/v1/auth/csrf").set("X-Forwarded-Proto", "https").expect(200);
      const anonymous = csrf.headers["set-cookie"][0].split(";")[0]; sessions.add(sid(anonymous));
      const loggedIn = await request(production).post("/api/v1/auth/login").set("X-Forwarded-Proto", "https")
        .set("Origin", settings.origin).set("Cookie", anonymous).set("X-CSRF-Token", csrf.body.csrfToken)
        .send({ email: user.email, password }).expect(200);
      const cookie = loggedIn.headers["set-cookie"][0].split(";")[0]; sessions.add(sid(cookie));
      const current = await request(production).get("/api/v1/auth/csrf").set("X-Forwarded-Proto", "https").set("Cookie", cookie).expect(200);
      const changed = await request(production).post(path).set("X-Forwarded-Proto", "https").set("Origin", settings.origin)
        .set("Cookie", cookie).set("X-CSRF-Token", current.body.csrfToken).send({ currentPassword: password, newEmail: address("production-new") }).expect(200);
      expect(changed.headers["set-cookie"][0]).toMatch(/^__Host-caferacer\.sid=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax/u);
      expect(changed.headers["cache-control"]).toBe("no-store"); expect(await sessionRows(user)).toEqual([]);
      await anonymousCookie(local.cookie);
      const state = await request(production).get("/api/v1/auth/session").set("X-Forwarded-Proto", "https").set("Cookie", cookie).expect(200);
      expect(state.body).toEqual({ authenticated: false, user: null });
    } finally { await independentStore.close(); }
  });
});
