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
import * as passwords from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";

const path = "/api/v1/users/me/password-change", origin = "http://localhost:5173";
const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
const password = "  contraseña ficticia 🔑  ", replacement = "  nueva contraseña ficticia 🔒  ";
const gate = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const sid = cookie => decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0];

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-66/67/76 password changes with isolated PostgreSQL 18", () => {
  let db, pool, app, store, restore, evidence, logger, logs;
  const users = new Set(), sessions = new Set(), marker = "password-change-" + randomUUID();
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
  const attemptLogin = (context, user, secret) => context.agent.post("/api/v1/auth/login").set("Origin", origin)
    .set("X-CSRF-Token", context.token).send({ email: user.email, password: secret });
  async function login(user, secret = password) {
    const context = await anonymous(), response = await attemptLogin(context, user, secret).expect(200);
    const cookie = response.headers["set-cookie"][0].split(";")[0]; sessions.add(sid(cookie));
    return { ...context, cookie, user, token: (await context.agent.get("/api/v1/auth/csrf")).body.csrfToken };
  }
  const change = (context, newPassword = replacement, currentPassword = password) => context.agent.post(path).set("Origin", origin)
    .set("X-CSRF-Token", context.token).send({ currentPassword, newPassword });
  const changeEmail = (context, email) => context.agent.post("/api/v1/users/me/email-change").set("Origin", origin)
    .set("X-CSRF-Token", context.token).send({ currentPassword: password, newEmail: email });
  const row = async user => (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [user.id])).rows[0];
  const sessionRows = async user => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions WHERE sess->'user'->>'id'=$1 ORDER BY sid", [user.id])).rows;
  async function anonymousCookie(cookie) {
    const response = await request(app).get("/api/v1/auth/session").set("Cookie", cookie).expect(200);
    expect(response.body).toEqual({ authenticated: false, user: null });
    expect(response.headers["set-cookie"]).toBeUndefined();
  }
  async function blocked(client) {
    const { rows: [pid] } = await client.query("SELECT pg_backend_pid() AS id");
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      if ((await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid.id])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }
  function confidential(response, hash) {
    const serialized = JSON.stringify([response.body, response.text, logs]);
    for (const secret of [password, replacement, hash].filter(Boolean)) expect(serialized).not.toContain(secret);
    expect(serialized).not.toMatch(/\$argon2|usr_password_hash|private fault marker/u);
    expect(response.headers["cache-control"]).toBe("no-store");
  }

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile("password-change-postgres"), [
      ["test", new URL(import.meta.url)],
      ...["controller", "service", "repository", "validation", "routes", "mapper"].map(name =>
        ["users-" + name, new URL(`../src/modules/users/users.${name}.js`, import.meta.url)]),
      ...["controller", "service", "repository"].map(name => ["auth-" + name, new URL(`../src/modules/auth/auth.${name}.js`, import.meta.url)]),
      ...["passwords", "credentials.validation", "session-persistence", "sessions", "session-lifetime", "csrf"].map(name => [name, new URL(`../src/security/${name}.js`, import.meta.url)]),
      ["sandbox", new URL("./support/postgres-sandbox.js", import.meta.url)],
    ]);
    await evidence.check("preflight: empty caferacer_test, approved catalogue and unchanged application privileges", async () => {
      db = await new PostgresSandbox().open();
      expect((await db.owner.query("SELECT count(*)::int AS n FROM public.http_sessions")).rows[0].n).toBe(0);
      restore = installTestEnvironment(db.config.app);
      ({ pool } = await import("../src/db/pool.js")); ({ logger } = await import("../src/logging/logger.js"));
      const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
      store = createSessionStore(pool); const set = store.set.bind(store);
      store.set = (id, value, done) => { sessions.add(id); set(id, value, done); };
      app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store });
    });
  });
  beforeEach(async () => {
    await db.clearRequestLimits(); logs = []; vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line))); });
  afterAll(async () => {
    try {
      if (store) await store.close(); if (pool) await pool.end();
      if (db?.before) {
        await db.owner.query("BEGIN");
        try {
          const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...users]])).rows;
          for (const record of owned) expect(record.usr_email.startsWith(marker)).toBe(true);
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

  check("204 changes only the hash, revokes all own sessions, preserves foreign/anonymous sessions and permits login only with the exact new password", async () => {
    const user = await fixture("success"), other = await fixture("foreign"), first = await login(user), second = await login(user);
    const foreign = await login(other), visitor = await anonymous(), before = await row(user), preserved = await sessionRows(other);
    const response = await change(first).expect(204);
    expect(response.text).toBe(""); expect(response.headers["content-type"]).toBeUndefined();
    expect(response.headers["set-cookie"][0]).toMatch(/^caferacer\.sid=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax/u);
    const updated = await row(user);
    expect(updated).toEqual({ ...before, usr_password_hash: expect.stringMatching(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/u) });
    expect(updated.usr_password_hash).not.toBe(before.usr_password_hash);
    expect(await passwords.verifyPassword(updated.usr_password_hash, replacement)).toBe(true);
    expect(await passwords.verifyPassword(updated.usr_password_hash, password)).toBe(false);
    expect(await sessionRows(user)).toEqual([]); expect(await sessionRows(other)).toEqual(preserved);
    expect((await db.owner.query("SELECT sid FROM public.http_sessions WHERE sid=$1", [sid(visitor.cookie)])).rows).toHaveLength(1);
    await anonymousCookie(first.cookie); await anonymousCookie(second.cookie);
    expect((await foreign.agent.get("/api/v1/auth/session")).body.authenticated).toBe(true);
    confidential(response, updated.usr_password_hash);
    for (const secret of [password, replacement.trim()]) await attemptLogin(await anonymous(), user, secret).expect(401);
    const authenticated = await login(user, replacement);
    expect((await authenticated.agent.get("/api/v1/users/me")).body.id).toBe(user.id);
  });

  for (const [label, secret] of [["minimum", "x".repeat(15)], ["maximum", "🔑".repeat(128)], ["exact-unicode", " e\u0301\0 contraseña ficticia 🔑 "]]) {
    check(`stores and verifies ${label} without transformations or additional composition rules`, async () => {
      const user = await fixture(label), context = await login(user);
      await change(context, secret).expect(204);
      const updated = await row(user);
      expect(await passwords.verifyPassword(updated.usr_password_hash, secret)).toBe(true);
      await login(user, secret);
      if (label === "exact-unicode") {
        expect(await passwords.verifyPassword(updated.usr_password_hash, secret.normalize("NFC"))).toBe(false);
        expect(JSON.stringify(logs)).not.toContain(JSON.stringify(secret).slice(1, -1));
      }
    });
  }

  check("wrong current password returns safe 403 with unchanged account and sessions", async () => {
    const user = await fixture("wrong"), first = await login(user); await login(user);
    const before = await row(user), technical = await sessionRows(user);
    const response = await change(first, replacement, "contraseña equivocada").expect(403);
    expect(response.headers["content-type"]).toMatch(/application\/problem\+json/u); expect(response.headers["set-cookie"]).toBeUndefined();
    confidential(response, before.usr_password_hash); expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
  });

  check("anonymous/inactive/changed-context sessions return 401 without changing a password", async () => {
    const visitor = await anonymous(); await change(visitor).expect(401);
    const user = await fixture("inactive"), context = await login(user), before = await row(user);
    for (const sql of ["usr_active=false", "usr_administrative_role='general_administrator'"]) {
      await db.owner.query(`UPDATE public.users SET ${sql} WHERE usr_id=$1`, [user.id]);
      const technical = await sessionRows(user); confidential(await change(context).expect(401), before.usr_password_hash);
      expect(await sessionRows(user)).toEqual(technical);
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=NULL WHERE usr_id=$1", [user.id]);
    }
    expect(await row(user)).toEqual(before);
  });

  check("CSRF, origin and strict body validation reject requests without revoking any session", async () => {
    const user = await fixture("csrf"), context = await login(user), foreign = await anonymous();
    const before = await row(user), technical = await sessionRows(user);
    for (const token of [undefined, "wrong", foreign.token]) {
      const call = context.agent.post(path).set("Origin", origin).send({ currentPassword: password, newPassword: replacement });
      if (token) call.set("X-CSRF-Token", token); confidential(await call.expect(403), before.usr_password_hash);
    }
    await context.agent.post(path).set("Origin", "https://attacker.test").set("X-CSRF-Token", context.token)
      .send({ currentPassword: password, newPassword: replacement }).expect(403);
    await context.agent.post(path).set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ currentPassword: password, newPassword: replacement, id: user.id }).expect(422);
    expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
  });

  for (const mode of ["idle", "absolute"]) check(`${mode} expiry denies password change despite a valid browser cookie`, async () => {
    const user = await fixture("expired-" + mode), context = await login(user), before = await row(user), data = (await sessionRows(user))[0].sess, now = Date.now();
    data.createdAt = now - ABSOLUTE_LIMIT - 5000; data.authenticatedAt = mode === "absolute" ? data.createdAt : now - IDLE_LIMIT - 5000;
    data.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    await db.owner.query("UPDATE public.http_sessions SET sess=$1::json WHERE sid=$2", [JSON.stringify(data), sid(context.cookie)]);
    await change(context).expect(403); expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual([]);
  });

  check("hashing failure has no credential/session effects and exposes no password", async () => {
    const user = await fixture("hash-failure"), context = await login(user), before = await row(user), technical = await sessionRows(user);
    vi.spyOn(passwords, "hashPassword").mockRejectedValueOnce(new Error("private fault marker"));
    confidential(await change(context).expect(500), before.usr_password_hash);
    expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
  });

  for (const afterDelete of [false, true]) check(`failure ${afterDelete ? "after" : "before"} revocation rolls back the real hash update and all sessions`, async () => {
    const user = await fixture("rollback-" + afterDelete), context = await login(user); await login(user);
    const before = await row(user), technical = await sessionRows(user), original = usersRepository.deleteUserSessions;
    vi.spyOn(usersRepository, "deleteUserSessions").mockImplementationOnce(async (...args) => {
      if (afterDelete) await original(...args);
      throw Object.assign(new Error("private fault marker"), { code: "57P03" });
    });
    const response = await change(context).expect(503); confidential(response, before.usr_password_hash);
    expect(response.headers["set-cookie"]).toBeUndefined(); expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical);
  });

  for (const committed of [false, true]) check(`lost COMMIT acknowledgement (${committed ? "committed" : "not committed"}) does not retry or recreate sessions`, async () => {
    const user = await fixture("commit-" + committed), context = await login(user), before = await row(user), technical = await sessionRows(user);
    const connect = pool.connect.bind(pool); let commits = 0;
    vi.spyOn(pool, "connect").mockImplementation(callback => {
      if (typeof callback === "function") return connect(callback);
      return connect().then(client => {
        const query = client.query.bind(client), release = client.release.bind(client);
        client.query = async (sql, values) => {
          if (sql === "COMMIT") {
            commits++; if (committed) await query(sql);
            throw Object.assign(new Error("private fault marker"), { code: "ECONNRESET" });
          }
          return query(sql, values);
        };
        client.release = () => { client.query = query; client.release = release; release(); }; return client;
      });
    });
    const response = await change(context).expect(500); confidential(response, before.usr_password_hash);
    expect(commits).toBe(1); expect(response.headers["set-cookie"]).toBeUndefined();
    if (committed) {
      expect(await passwords.verifyPassword((await row(user)).usr_password_hash, replacement)).toBe(true);
      expect(await sessionRows(user)).toEqual([]); await anonymousCookie(context.cookie);
    } else { expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual(technical); }
  });

  check("two concurrent password changes cannot commit together or retain either old session", async () => {
    const user = await fixture("parallel"), first = await login(user), second = await login(user), alternate = "otra contraseña ficticia 🔐";
    const lock = usersRepository.lockOwnCredentials, ready = gate(); let entered = 0;
    vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementation(async (...args) => {
      if (++entered === 2) ready.resolve();
      await ready.promise; return lock(...args);
    });
    const results = await Promise.all([change(first), change(second, alternate)]);
    expect(entered).toBe(2);
    expect(results.map(result => result.status).sort()).toEqual([204, 401]);
    const stored = (await row(user)).usr_password_hash;
    expect(await passwords.verifyPassword(stored, results[0].status === 204 ? replacement : alternate)).toBe(true);
    expect(await sessionRows(user)).toEqual([]); await anonymousCookie(first.cookie); await anonymousCookie(second.cookie);
  });

  check("a login already verified against the old hash cannot persist after password revocation", async () => {
    const user = await fixture("late-login"), context = await login(user), visitor = await anonymous();
    const original = authRepository.lockLoginUser, verified = gate(), release = gate();
    vi.spyOn(authRepository, "lockLoginUser").mockImplementationOnce(async (...args) => { verified.resolve(); await release.promise; return original(...args); });
    const pending = attemptLogin(visitor, user, password).then(value => value); await verified.promise;
    try { await change(context).expect(204); } finally { release.resolve(); }
    expect((await pending).status).toBe(401); expect(await sessionRows(user)).toEqual([]);
  });

  check("password change waits for a prior login and revokes its new SID without a second Store.set", async () => {
    const user = await fixture("early-login"), context = await login(user), visitor = await anonymous();
    const insert = authRepository.insertAuthenticatedSession, lock = usersRepository.lockOwnCredentials;
    const held = gate(), release = gate(), attempted = gate(), implicit = vi.spyOn(store, "set");
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementationOnce(async (...args) => { await insert(...args); held.resolve(); await release.promise; });
    const pending = attemptLogin(visitor, user, password).then(value => value); await held.promise;
    vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementationOnce((client, owner) => {
      const wait = blocked(client), result = lock(client, owner); attempted.resolve(wait); return result;
    });
    const changing = change(context).then(value => value);
    try { await attempted.promise; } finally { release.resolve(); }
    const response = await pending; expect(response.status).toBe(200);
    sessions.add(sid(response.headers["set-cookie"][0].split(";")[0]));
    expect((await changing).status).toBe(204); expect(implicit).not.toHaveBeenCalled(); expect(await sessionRows(user)).toEqual([]);
    await anonymousCookie(response.headers["set-cookie"][0].split(";")[0]);
  });

  for (const first of ["password", "email"]) check(`${first} change wins a real row-lock wait against the other credential mutation`, async () => {
    const user = await fixture("mixed-" + first), one = await login(user), two = await login(user), before = await row(user);
    const ownSession = usersRepository.lockOwnSession, ownCredentials = usersRepository.lockOwnCredentials;
    const held = gate(), release = gate(), attempted = gate();
    vi.spyOn(usersRepository, "lockOwnSession").mockImplementationOnce(async (...args) => { held.resolve(); await release.promise; return ownSession(...args); });
    const winner = (first === "password" ? change(one) : changeEmail(one, address("mixed-new-email"))).then(value => value); await held.promise;
    vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementationOnce((client, owner) => {
      const wait = blocked(client), result = ownCredentials(client, owner); attempted.resolve(wait); return result;
    });
    const loser = (first === "password" ? changeEmail(two, address("must-not-apply")) : change(two)).then(value => value);
    try { await attempted.promise; } finally { release.resolve(); }
    expect((await winner).status).toBe(first === "password" ? 204 : 200); expect((await loser).status).toBe(401);
    const current = await row(user);
    expect(current.usr_email).toBe(first === "password" ? before.usr_email : address("mixed-new-email"));
    if (first === "email") expect(current.usr_password_hash).toBe(before.usr_password_hash);
    else expect(await passwords.verifyPassword(current.usr_password_hash, replacement)).toBe(true);
    expect(await sessionRows(user)).toEqual([]);
  });

  for (const first of ["profile", "password"]) check(`${first} first: profile coordination never resurrects a revoked session`, async () => {
    const user = await fixture("profile-" + first), context = await login(user), before = await row(user);
    const held = gate(), release = gate(), attempted = gate();
    const patch = () => context.agent.patch("/api/v1/users/me").set("Origin", origin).set("X-CSRF-Token", context.token).send({ name: "Perfil confirmado" });
    let editing, changing;
    if (first === "profile") {
      const save = usersRepository.updateProfileSession, lock = usersRepository.lockOwnCredentials;
      vi.spyOn(usersRepository, "updateProfileSession").mockImplementationOnce(async (...args) => {
        const result = await save(...args); held.resolve(); await release.promise; return result;
      });
      editing = patch().then(value => value); await held.promise;
      vi.spyOn(usersRepository, "lockOwnCredentials").mockImplementationOnce((client, owner) => {
        const wait = blocked(client), result = lock(client, owner); attempted.resolve(wait); return result;
      });
      changing = change(context).then(value => value);
      try { await attempted.promise; } finally { release.resolve(); }
    } else {
      const update = usersRepository.updateOwnProfile;
      vi.spyOn(usersRepository, "updateOwnProfile").mockImplementationOnce(async (...args) => { held.resolve(); await release.promise; return update(...args); });
      editing = patch().then(value => value); await held.promise;
      try { changing = await change(context).expect(204); } finally { release.resolve(); }
    }
    expect((await editing).status).toBe(first === "profile" ? 200 : 401);
    expect((await changing).status).toBe(204);
    expect((await row(user)).usr_name).toBe(first === "profile" ? "Perfil confirmado" : before.usr_name);
    expect(await sessionRows(user)).toEqual([]); await anonymousCookie(context.cookie);
  });

  check("logout between initial authentication and locked-session revalidation prevents password change", async () => {
    const user = await fixture("logout"), context = await login(user), before = await row(user), original = usersRepository.lockOwnSession;
    const loaded = gate(), release = gate();
    vi.spyOn(usersRepository, "lockOwnSession").mockImplementationOnce(async (...args) => { loaded.resolve(); await release.promise; return original(...args); });
    const pending = change(context).then(value => value); await loaded.promise;
    try {
      await request(app).post("/api/v1/auth/logout").set("Origin", origin).set("Cookie", context.cookie).set("X-CSRF-Token", context.token).expect(204);
    } finally { release.resolve(); }
    expect((await pending).status).toBe(401); expect(await row(user)).toEqual(before); expect(await sessionRows(user)).toEqual([]);
  });
});
