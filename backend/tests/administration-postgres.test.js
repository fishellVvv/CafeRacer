import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import pino from "pino";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { hashPassword } from "../src/security/passwords.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as authRepository from "../src/modules/auth/auth.repository.js";
import * as auditRepository from "../src/modules/audit/audit.repository.js";

const general = "general_administrator", manager = "establishment_manager";
const origin = "http://localhost:5173", password = "contraseña ficticia administrativa 🔑";
const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString("base64url"), APP_ORIGIN: origin });
const administration = (administrativeRole, managedEstablishmentId = null) => ({ administrativeRole, managedEstablishmentId });
const path = id => `/api/v1/admin/users/${id}/administration`;
const sid = cookie => decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0];
const gate = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I02.5 / API-71/72/77/87 with isolated PostgreSQL 18", () => {
  let db, pool, app, store, restore, hash, logger, venues;
  const users = new Map(), sessions = new Set(), marker = "administration-" + randomUUID();
  async function fixture(role = null, establishment = null, active = true) {
    const email = `${marker}-${users.size}@example.test`;
    const { rows: [user] } = await db.owner.query(`INSERT INTO public.users
      (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash,usr_administrative_role,usr_est_managed_id,usr_active)
      VALUES ('Prueba','Ficticia','+34 000',$1,$2,$3,$4,$5) RETURNING usr_id AS id,usr_email AS email`, [email, hash, role, establishment, active]);
    users.set(user.id, user); return user;
  }
  async function anonymous() {
    const agent = request.agent(app), response = await agent.get("/api/v1/auth/csrf").expect(200);
    return { agent, token: response.body.csrfToken };
  }
  async function login(user) {
    const context = await anonymous();
    const response = await context.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", context.token)
      .send({ email: user.email, password }).expect(200);
    return { ...context, user, cookie: response.headers["set-cookie"][0].split(";")[0],
      token: (await context.agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken };
  }
  const patch = (context, user, data) => context.agent.patch(path(user.id)).set("Origin", origin).set("X-CSRF-Token", context.token).send(data);
  const activate = (context, user) => context.agent.post(`/api/v1/admin/users/${user.id}/activate`).set("Origin", origin).set("X-CSRF-Token", context.token);
  const row = async user => (await db.owner.query("SELECT * FROM public.users WHERE usr_id=$1", [user.id])).rows[0];
  const storedSessions = async user => (await db.owner.query("SELECT sid,sess,expire FROM public.http_sessions WHERE sess->'user'->>'id'=$1 ORDER BY sid", [user.id])).rows;
  const audits = async user => (await db.owner.query("SELECT * FROM public.operation_records WHERE orc_usr_id=$1 ORDER BY orc_id", [user.id])).rows;
  const state = async user => ({ user: await row(user), sessions: await storedSessions(user), audits: await audits(user) });
  async function blocked(pid) {
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      if ((await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); venues = (await db.load()).venues;
    restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js")); ({ logger } = await import("../src/logging/logger.js"));
    const { createApp } = await import("../src/app.js"), { createSessionStore } = await import("../src/security/sessions.js");
    store = createSessionStore(pool); const set = store.set.bind(store);
    store.set = (id, value, done) => { sessions.add(id); set(id, value, done); };
    app = createApp({ sessionConfig: config, sessionPool: pool, sessionStore: store }); hash = await hashPassword(password);
  });
  beforeEach(() => {
    vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(() => {});
    const insert = authRepository.insertAuthenticatedSession;
    vi.spyOn(authRepository, "insertAuthenticatedSession").mockImplementation((client, id, value) => {
      sessions.add(id); return insert(client, id, value);
    });
  });
  afterAll(async () => {
    try {
      await store?.close(); await pool?.end();
      if (db?.before) {
        const ids = [...users.keys()];
        const owned = (await db.owner.query("SELECT usr_email FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids])).rows;
        expect(owned).toHaveLength(ids.length); expect(owned.every(user => user.usr_email.startsWith(marker))).toBe(true);
        const records = (await db.owner.query("SELECT orc_id,orc_usr_responsible_id FROM public.operation_records WHERE orc_usr_id=ANY($1::bigint[])", [ids])).rows;
        expect(records.every(record => users.has(record.orc_usr_responsible_id))).toBe(true);
        await db.owner.query("DELETE FROM public.operation_records WHERE orc_id=ANY($1::bigint[])", [records.map(record => record.orc_id)]);
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions]]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [ids]);
        await db.clearRequestLimits({ emails: [...users.values()].map(user => user.email) });
        await db.cleanup(); await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it("sets/clears roles and assignments atomically with exactly one minimal audit per actual change", async () => {
    const actor = await fixture(general), context = await login(actor), target = await fixture();
    let previous = administration(null), count = 0;
    for (const [changes, operation] of [
      [administration(manager), "set_role"], [administration(manager, venues.full.est_id), "set_manager"],
      [administration(manager, venues.tieA.est_id), "set_manager"], [administration(manager), "clear_manager"],
      [administration(general), "set_role"], [administration(null), "clear_role"],
      [administration(manager, venues.full.est_id), "set_role"], [administration(null), "clear_role"],
    ]) {
      const response = await patch(context, target, changes).expect(200).expect("Cache-Control", "no-store");
      expect(response.body).toEqual({ id: target.id, name: "Prueba", lastName: "Ficticia", phone: "+34 000", email: target.email, active: true, ...changes });
      const records = await audits(target); expect(records).toHaveLength(++count);
      const fields = Object.keys(changes).filter(key => previous[key] !== changes[key]);
      expect(records.at(-1)).toMatchObject({ orc_operation_type: operation, orc_origin: "human",
        orc_usr_responsible_id: actor.id, orc_usr_id: target.id, orc_system_origin: null, orc_change_summary: null,
        orc_previous_values: Object.fromEntries(fields.map(key => [key, previous[key]])),
        orc_new_values: Object.fromEntries(fields.map(key => [key, changes[key]])) });
      expect(records.at(-1).orc_occurred_at).toBeInstanceOf(Date);
      previous = changes;
    }
    const before = await state(target);
    await patch(context, target, previous).expect(200); expect(await state(target)).toEqual(before);
    // Multiple managers may share an establishment, including IDs beyond Number precision.
    for (const targetUser of [target, await fixture()]) await patch(context, targetUser, administration(manager, venues.full.est_id)).expect(200);
    const detail = await context.agent.get(`/api/v1/admin/users/${target.id}`).expect(200);
    expect(detail.body.managedEstablishmentId).toBe("9007199254740993");
  });

  it("strictly validates both body fields, IDs, queries and existing establishments without side effects", async () => {
    const context = await login(await fixture(general)), target = await fixture(), before = await state(target);
    for (const body of [{}, { administrativeRole: manager }, { managedEstablishmentId: null }, administration("admin"),
      administration(null, venues.full.est_id), administration(general, venues.full.est_id), administration(manager, 1),
      administration(manager, "01"), administration(manager, "9223372036854775808"), { ...administration(null), active: false }]) {
      const response = await patch(context, target, body).expect(422).expect("Content-Type", /application\/problem\+json/u);
      expect(response.body.errors[0].source).toBe("body");
    }
    await patch(context, target, administration(manager, "9223372036854775806")).expect(422);
    await patch(context, { id: "01" }, administration(null)).expect(400);
    await patch(context, { id: "9223372036854775806" }, administration(null)).expect(404);
    await context.agent.patch(path(target.id) + "?active=true").set("Origin", origin).set("X-CSRF-Token", context.token).send(administration(null)).expect(400);
    await context.agent.patch(path(target.id)).set("Origin", origin).set("X-CSRF-Token", context.token).type("json").send('{"administrativeRole":').expect(400);
    expect(await state(target)).toEqual(before);
  });

  it("requires authentication, current general-administrator permissions and CSRF", async () => {
    const target = await fixture(), visitor = await anonymous(), before = await state(target);
    await patch(visitor, target, administration(manager)).expect(401);
    for (const role of [null, manager]) await patch(await login(await fixture(role)), target, administration(manager)).expect(403);
    const context = await login(await fixture(general));
    await context.agent.patch(path(target.id)).set("Origin", origin).send(administration(manager)).expect(403);
    await context.agent.patch(path(target.id)).set("Origin", "https://attacker.test").set("X-CSRF-Token", context.token).send(administration(manager)).expect(403);
    expect(await state(target)).toEqual(before);
  });

  it("rejects self-demotion with 409 even when other administrators exist and preserves sessions/audit", async () => {
    const actor = await fixture(general), context = await login(actor), before = await state(actor);
    for (const role of [null, manager]) await patch(context, actor, administration(role)).expect(409).expect("Content-Type", /application\/problem\+json/u);
    expect(await state(actor)).toEqual(before);
    await context.agent.get("/api/v1/admin/users").expect(200);
  });

  it("invalidates every target session, preserves third parties and rejects an obsolete assignment", async () => {
    const context = await login(await fixture(general)), target = await fixture(manager, venues.full.est_id);
    const first = await login(target), second = await login(target), third = await fixture(), other = await login(third);
    const unaffected = await storedSessions(third), actorSessions = await storedSessions(context.user);
    const oldSessions = await storedSessions(target);
    await patch(context, target, administration(manager, venues.tieA.est_id)).expect(200);
    expect(await storedSessions(target)).toEqual([]); expect(await storedSessions(third)).toEqual(unaffected);
    expect(await storedSessions(context.user)).toEqual(actorSessions);
    for (const stale of [first, second]) expect((await stale.agent.get("/api/v1/auth/session").expect(200)).body.authenticated).toBe(false);
    await other.agent.get("/api/v1/users/me").expect(200);
    // Simulate a still-present old SID: server state must independently reject it.
    const old = oldSessions[0];
    await db.owner.query("INSERT INTO public.http_sessions(sid,sess,expire) VALUES ($1,$2::json,$3)", [old.sid, JSON.stringify(old.sess), old.expire]);
    const cookie = sid(first.cookie) === old.sid ? first.cookie : second.cookie;
    await request(app).get(`/api/v1/admin/users/${target.id}`).set("Cookie", cookie).expect(401);
    const renewed = await login(target);
    expect((await renewed.agent.get("/api/v1/auth/session").expect(200)).body.user.managedEstablishmentId).toBe(venues.tieA.est_id);
  });

  it("rolls back user changes, session deletion and audit when a transaction step fails", async () => {
    const context = await login(await fixture(general));
    for (const stage of ["sessions", "audit"]) {
      const target = await fixture(); await login(target); const before = await state(target);
      const repository = stage === "sessions" ? usersRepository : auditRepository;
      const method = stage === "sessions" ? "deleteUserSessions" : "insertUserOperation", original = repository[method];
      const failure = vi.spyOn(repository, method).mockImplementationOnce(async (...args) => {
        await original(...args); throw new Error("controlled transaction failure");
      });
      const response = await patch(context, target, administration(manager)).expect(500);
      expect(response.text).not.toContain("controlled transaction failure");
      expect(await state(target)).toEqual(before); failure.mockRestore();
    }
  });

  it("serializes reciprocal administrator demotions with real row waits and leaves an active administrator", async () => {
    // Only the two administrators in this scenario remain active generals.
    await db.owner.query("UPDATE public.users SET usr_administrative_role=NULL,usr_est_managed_id=NULL WHERE usr_id=ANY($1::bigint[])", [[...users.keys()]]);
    const a = await fixture(general), b = await fixture(general), first = await login(a), second = await login(b);
    const held = gate(), release = gate(), waiting = gate(), original = usersRepository.lockAdministrationUsers;
    let calls = 0;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (client, ...args) => {
      const index = calls++;
      if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      const result = await original(client, ...args);
      if (index === 0) { held.resolve(); await release.promise; }
      return result;
    });
    const one = patch(first, b, administration(null)).then(response => response);
    let two;
    try {
      await held.promise; two = patch(second, a, administration(null)).then(response => response);
      await blocked(await waiting.promise);
    } finally { release.resolve(); }
    const results = await Promise.all([one, two]); expect(results.map(response => response.status).sort()).toEqual([200, 401]);
    const survivors = [await row(a), await row(b)].filter(user => user.usr_active && user.usr_administrative_role === general);
    expect(survivors).toHaveLength(1); expect([...(await audits(a)), ...(await audits(b))]).toHaveLength(1);
    expect((await db.owner.query("SELECT count(*)::int AS n FROM public.users WHERE usr_active AND usr_administrative_role=$1", [general])).rows[0].n).toBe(1);
    const survivor = survivors[0].usr_id === a.id ? first : second;
    await patch(survivor, survivor.user, administration(null)).expect(409);
  });

  it("coordinates login and credential changes with administration in user-before-session order", async () => {
    for (const mode of ["login", "credentials"]) {
      const context = await login(await fixture(general)), target = await fixture(manager), old = await login(target);
      const held = gate(), release = gate(), waiting = gate(), lockUsers = usersRepository.lockAdministrationUsers;
      const administrationLock = vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => {
        const result = await lockUsers(...args); held.resolve(); await release.promise; return result;
      });
      const repository = mode === "login" ? authRepository : usersRepository;
      const method = mode === "login" ? "lockLoginUser" : "lockOwnCredentials", original = repository[method];
      const competingLock = vi.spyOn(repository, method).mockImplementationOnce(async (client, ...args) => {
        waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
        return original(client, ...args);
      });
      const update = patch(context, target, administration(null)).then(response => response);
      let competing;
      try {
        await held.promise;
        if (mode === "login") {
          const fresh = await anonymous();
          competing = fresh.agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", fresh.token)
            .send({ email: target.email, password }).then(response => response);
        } else {
          competing = old.agent.post("/api/v1/users/me/password-change").set("Origin", origin).set("X-CSRF-Token", old.token)
            .send({ currentPassword: password, newPassword: password + " nueva" }).then(response => response);
        }
        await blocked(await waiting.promise);
      } finally { release.resolve(); }
      const [changed, result] = await Promise.all([update, competing]); expect(changed.status).toBe(200);
      expect(result.status).toBe(mode === "login" ? 200 : 401);
      if (mode === "login") expect(result.body.user.administrativeRole).toBeNull();
      expect((await row(target)).usr_password_hash).toBe(hash);
      expect((await storedSessions(target)).some(record => record.sid === sid(old.cookie))).toBe(false);
      expect(await audits(target)).toHaveLength(1);
      administrationLock.mockRestore(); competingLock.mockRestore();
    }
  });

  it("rechecks the actor's stored session after waiting for user locks", async () => {
    const actor = await fixture(general), context = await login(actor), target = await fixture(), before = await state(target);
    const waiting = gate(), original = usersRepository.lockAdministrationUsers;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (client, ...args) => {
      waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return original(client, ...args);
    });
    await db.owner.query("BEGIN");
    await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [actor.id]);
    const pending = patch(context, target, administration(manager)).then(response => response);
    try {
      await blocked(await waiting.promise);
      await db.owner.query("DELETE FROM public.http_sessions WHERE sid=$1", [sid(context.cookie)]);
    } finally { await db.owner.query("COMMIT"); }
    expect((await pending).status).toBe(401); expect(await state(target)).toEqual(before);
    expect(await storedSessions(actor)).toEqual([]);
  });

  it("reactivates only the account flag, records one minimal audit and never restores old sessions", async () => {
    const actor = await fixture(general), context = await login(actor), target = await fixture(manager);
    await patch(context, target, administration(manager, venues.full.est_id)).expect(200);
    const old = await login(target), otherOld = await login(target), actorBefore = await state(actor);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [target.id]);
    const before = await state(target);
    const response = await activate(context, target).expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ id: target.id, name: "Prueba", lastName: "Ficticia", phone: "+34 000", email: target.email,
      active: true, administrativeRole: manager, managedEstablishmentId: venues.full.est_id });
    expect(await row(target)).toEqual({ ...before.user, usr_active: true });
    const records = await audits(target); expect(records).toHaveLength(before.audits.length + 1);
    expect(records.slice(0, -1)).toEqual(before.audits);
    expect(records.at(-1)).toMatchObject({ orc_operation_type: "activate", orc_origin: "human", orc_usr_responsible_id: actor.id,
      orc_usr_id: target.id, orc_previous_values: { active: false }, orc_new_values: { active: true }, orc_change_summary: null });
    expect(await storedSessions(target)).toEqual([]); expect(await state(actor)).toEqual(actorBefore);
    for (const previous of [old, otherOld]) await request(app).get("/api/v1/users/me").set("Cookie", previous.cookie).expect(401);
    const fresh = await login(target); await fresh.agent.get("/api/v1/users/me").expect(200);
    const active = await state(target);
    await activate(context, target).expect(409).expect("Content-Type", /application\/problem\+json/u);
    expect(await state(target)).toEqual(active);
  });

  it("rejects activation without authorization/CSRF, invalid input and missing accounts without effects", async () => {
    const target = await fixture(null, null, false), before = await state(target);
    await activate(await anonymous(), target).expect(401);
    for (const role of [null, manager]) await activate(await login(await fixture(role)), target).expect(403);
    const context = await login(await fixture(general));
    await context.agent.post(`/api/v1/admin/users/${target.id}/activate`).set("Origin", origin).expect(403);
    await activate(context, { id: "01" }).expect(400);
    await activate(context, { id: "9223372036854775806" }).expect(404);
    await activate(context, target).send({ active: false }).expect(422);
    expect(await state(target)).toEqual(before);
  });

  it("rolls back activation, residual-session deletion and the inserted audit together", async () => {
    const context = await login(await fixture(general)), target = await fixture(), old = await login(target);
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [target.id]);
    const before = await state(target), insert = auditRepository.insertUserOperation;
    vi.spyOn(auditRepository, "insertUserOperation").mockImplementationOnce(async (...args) => {
      await insert(...args); throw new Error("controlled activation audit failure");
    });
    const response = await activate(context, target).expect(500);
    expect(response.text).not.toContain("controlled activation audit failure"); expect(await state(target)).toEqual(before);
    expect((await storedSessions(target))[0].sid).toBe(sid(old.cookie));
  });

  it("serializes concurrent activations with one success, one conflict and a single audit", async () => {
    const context = await login(await fixture(general)), target = await fixture(null, null, false);
    const held = gate(), release = gate(), waiting = gate(), original = usersRepository.lockAdministrationUsers;
    let calls = 0;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (client, ...args) => {
      const index = calls++;
      if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      const result = await original(client, ...args);
      if (index === 0) { held.resolve(); await release.promise; }
      return result;
    });
    const first = activate(context, target).then(response => response); let second;
    try {
      await held.promise; second = activate(context, target).then(response => response);
      await blocked(await waiting.promise);
    } finally { release.resolve(); }
    expect((await Promise.all([first, second])).map(response => response.status).sort()).toEqual([200, 409]);
    expect((await row(target)).usr_active).toBe(true); expect(await audits(target)).toHaveLength(1);
  });

  it("revalidates authorization after waiting for a concurrent API-72 demotion of the acting administrator", async () => {
    const actor = await fixture(general), context = await login(actor), other = await login(await fixture(general));
    const target = await fixture(null, null, false), before = await state(target);
    const held = gate(), release = gate(), waiting = gate(), original = usersRepository.lockAdministrationUsers;
    let calls = 0;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (client, ...args) => {
      const index = calls++;
      if (index === 1) waiting.resolve((await client.query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      const result = await original(client, ...args);
      if (index === 0) { held.resolve(); await release.promise; }
      return result;
    });
    const demotion = patch(other, actor, administration(manager)).then(response => response); let activation;
    try {
      await held.promise; activation = activate(context, target).then(response => response);
      await blocked(await waiting.promise);
    } finally { release.resolve(); }
    expect((await demotion).status).toBe(200); expect((await activation).status).toBe(401);
    expect(await state(target)).toEqual(before); expect(await storedSessions(actor)).toEqual([]);
  });
});
