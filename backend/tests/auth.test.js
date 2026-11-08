import request from "supertest";
import session from "express-session";
import pino from "pino";
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createTestApp as createApp } from "./support/test-app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";
import { hashPassword } from "../src/security/passwords.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { IDLE_LIMIT, ABSOLUTE_LIMIT } from "../src/security/session-lifetime.js";

const origin = "http://localhost:5173";
const config = sessionConfiguration({ SESSION_SECRET: "fictitious-login-secret-".repeat(3), APP_ORIGIN: origin });
const credentials = { email: " Person@example.test ", password: "  contraseña ficticia 🔑  " };
const context = { id: "9223372036854775807", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
let hash, row, store, app, agent, token, cookie, query, logs;
const login = (body = credentials) => agent.post("/api/v1/auth/login").set("Origin", origin)
  .set("X-CSRF-Token", token).send(body);
const logout = () => agent.post("/api/v1/auth/logout").set("Origin", origin).set("X-CSRF-Token", token);
async function readyToLogout() {
  const response = await login().expect(200);
  cookie = response.headers["set-cookie"][0].split(";")[0];
  token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
}
const stored = async () => new Promise((resolve, reject) =>
  store.all((error, rows) => error ? reject(error) : resolve(rows)));
const problem = response => {
  expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
};

beforeAll(async () => { hash = await hashPassword(credentials.password); });
beforeEach(async () => {
  logs = [];
  vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
  row = { usr_id: context.id, usr_name: context.name, usr_active: true,
    usr_administrative_role: null, usr_est_managed_id: null, usr_password_hash: hash };
  store = new session.MemoryStore();
  // Match production PgStore's disableTouch:true instead of MemoryStore's renewal.
  vi.spyOn(store, "touch").mockImplementation((_sid, _session, callback) => callback?.());
  app = createApp({ sessionConfig: config, sessionStore: store });
  agent = request.agent(app);
  const initial = await agent.get("/api/v1/auth/csrf").expect(200);
  token = initial.body.csrfToken; cookie = initial.headers["set-cookie"][0].split(";")[0];
  // Controlled SQL only; the separate PostgreSQL suite exercises the actual repositories.
  query = vi.spyOn(pool, "query").mockImplementation(async () => ({ rows: [row] }));
  vi.spyOn(pool, "connect").mockImplementation(async () => ({
    query: async (sql, values) => {
      if (sql.includes("INSERT INTO public.http_sessions")) {
        await new Promise((resolve, reject) => store.set(values[0], JSON.parse(values[1]), error => error ? reject(error) : resolve()));
      }
      if (sql.includes("DELETE FROM public.http_sessions")) {
        await new Promise((resolve, reject) => store.destroy(values[0], error => error ? reject(error) : resolve()));
      }
      return { rows: [row] };
    }, release: vi.fn(),
  }));
});
afterEach(() => store.clear());

describe("API-57/59 login and session HTTP with controlled SQL/store", () => {
  it("regenerates the identifier and CSRF, persists only allowed identity and returns SessionUser", async () => {
    const initial = Object.keys(await stored());
    const response = await login().expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ user: context });
    expect(query.mock.calls[0][1]).toEqual(["Person@example.test"]);
    expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(response.headers["set-cookie"][0]).toContain("SameSite=Lax");
    expect(response.headers["set-cookie"][0]).not.toContain(cookie);
    const entries = Object.entries(await stored());
    expect(entries).toHaveLength(1); expect(initial).not.toContain(entries[0][0]);
    expect(entries[0][1]).toMatchObject({ user: context, authenticatedAt: expect.any(Number), lastActivityAt: expect.any(Number) });
    expect(entries[0][1].lastActivityAt).toBe(entries[0][1].authenticatedAt);
    expect(entries[0][1].csrfToken).not.toBe(token);
    expect(JSON.stringify(entries)).not.toContain(hash);
    expect(JSON.stringify(entries)).not.toContain(credentials.password);
    const next = await agent.get("/api/v1/auth/csrf").expect(200);
    expect(next.body.csrfToken).toBe(entries[0][1].csrfToken);
    expect((await request(app).get("/api/v1/auth/session").set("Cookie", cookie)).body)
      .toEqual({ authenticated: false, user: null });
    expect(JSON.stringify([response.body, logs])).not.toContain(credentials.password);
    expect(JSON.stringify([response.body, logs])).not.toContain(hash);
  });

  it("uses exactly the same generic 401 for wrong passwords, unknown emails and inactive accounts", async () => {
    const bodies = [];
    bodies.push((await login({ ...credentials, password: "contraseña equivocada" }).expect(401)).body);
    query.mockResolvedValueOnce({ rows: [] }); bodies.push((await login().expect(401)).body);
    row.usr_active = false; bodies.push((await login().expect(401)).body);
    expect(bodies[0]).toEqual(bodies[1]); expect(bodies[1]).toEqual(bodies[2]);
    expect(bodies[0].detail).toBe("No se ha podido iniciar sesión con los datos facilitados.");
    expect(Object.values(await stored()).every(value => value.user === undefined)).toBe(true);
    expect((await agent.get("/api/v1/auth/csrf")).body.csrfToken).toBe(token);
  });

  it("rejects missing/wrong/unknown body fields, preserving structured public codes", async () => {
    for (const [body, field, code] of [
      [{ password: credentials.password }, "/email", "required"],
      [{ email: credentials.email }, "/password", "required"],
      [{ ...credentials, password: null }, "/password", "invalid_type"],
      [{ ...credentials, email: 8 }, "/email", "invalid_type"],
      [{ ...credentials, email: "not-email" }, "/email", "invalid_format"],
      [{ ...credentials, userId: "1" }, "/userId", "unknown_field"],
      [{ ...credentials, password: "x".repeat(129) }, "/password", "too_long"],
    ]) {
      const response = await login(body).expect(422); problem(response);
      expect(response.body.errors).toContainEqual(expect.objectContaining({ source: "body", field, code }));
    }
    for (const raw of ["null", "false", "[]"]) problem(await login(raw).type("json").expect(422));
    problem(await login('{"email":').type("json").expect(400));
    problem(await login("text").type("text/plain").expect(415));
    expect(query).not.toHaveBeenCalled();
  });

  it("validates empty query contracts and rejects CSRF or origin before checking credentials", async () => {
    const before = await stored();
    problem(await agent.post("/api/v1/auth/login?extra=1").set("Origin", origin)
      .set("X-CSRF-Token", token).send(credentials).expect(400));
    problem(await agent.get("/api/v1/auth/session?extra=1").expect(400));
    const foreign = (await request(app).get("/api/v1/auth/csrf")).body.csrfToken;
    for (const candidate of [undefined, "incorrect", foreign]) {
      const call = agent.post("/api/v1/auth/login").set("Origin", origin).send(credentials);
      if (candidate) call.set("X-CSRF-Token", candidate);
      problem(await call.expect(403));
    }
    problem(await agent.post("/api/v1/auth/login").set("Origin", "https://attacker.test")
      .set("X-CSRF-Token", token).send(credentials).expect(403));
    expect(query).not.toHaveBeenCalled();
    const id = Object.keys(before)[0];
    expect({ [id]: (await stored())[id] }).toEqual(before);
  });

  it("queries current identity passively, returns exact nullable fields and never renews timestamps", async () => {
    await login().expect(200);
    const before = await stored();
    const get = await agent.get("/api/v1/auth/session").expect(200).expect("Cache-Control", "no-store");
    expect(get.body).toEqual({ authenticated: true, user: context });
    expect(get.headers["set-cookie"]).toBeUndefined();
    expect(await stored()).toEqual(before);
    row.usr_name = "Nombre actual";
    expect((await agent.get("/API/V1/AUTH/SESSION/")).body.user.name).toBe("Nombre actual");
    expect(await stored()).toEqual(before);
  });

  it("returns anonymous without a cookie, store load or user query, and public GETs bypass sessions", async () => {
    const load = vi.spyOn(store, "get");
    const response = await request(app).get("/api/v1/auth/session").expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ authenticated: false, user: null });
    expect(response.headers["set-cookie"]).toBeUndefined();
    await agent.get("/api/v1/health").expect(200);
    expect(load).not.toHaveBeenCalled(); expect(query).not.toHaveBeenCalled();
  });

  it.each(["inactive", "missing", "role", "assignment"])("invalidates stale %s context on session inspection", async state => {
    await login().expect(200);
    if (state === "inactive") row.usr_active = false;
    if (state === "missing") query.mockResolvedValueOnce({ rows: [] });
    if (state === "role") row.usr_administrative_role = "general_administrator";
    if (state === "assignment") row.usr_est_managed_id = "5";
    expect((await agent.get("/api/v1/auth/session").expect(200)).body).toEqual({ authenticated: false, user: null });
    expect(Object.values(await stored()).some(value => value.user)).toBe(false);
  });

  it.each(["idle", "absolute", "missing timestamps"])("enforces %s expiration on the server even with a future cookie", async mode => {
    await login().expect(200);
    const [sid, data] = Object.entries(await stored())[0];
    const now = Date.now();
    data.createdAt = now - ABSOLUTE_LIMIT - 1000;
    data.authenticatedAt = mode === "absolute" ? data.createdAt : now - IDLE_LIMIT - 5000;
    data.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 500;
    if (mode === "missing timestamps") { delete data.createdAt; delete data.authenticatedAt; delete data.csrfToken; }
    data.cookie.expires = new Date(now + IDLE_LIMIT).toISOString();
    await new Promise(resolve => store.set(sid, data, resolve));
    query.mockClear();
    const response = await agent.get("/api/v1/auth/session").expect(200);
    expect(response.body).toEqual({ authenticated: false, user: null });
    expect(query).not.toHaveBeenCalled();
    expect((await stored())[sid]).toBeUndefined();
  });

  it("denies old and foreign CSRF after login; the replacement token authorizes the next login", async () => {
    await login().expect(200);
    problem(await login().expect(403));
    const next = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    expect(next).not.toBe(token);
    await agent.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", next).send(credentials).expect(200);
  });

  it("does not report authentication success when regeneration or persistence fails", async () => {
    vi.spyOn(store, "destroy").mockImplementationOnce((_sid, callback) => callback(new Error("private destroy failure")));
    problem(await login().expect(500));
    // Obtain a new anonymous context after the failed regeneration.
    token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    const set = vi.spyOn(store, "set").mockImplementationOnce((_sid, _data, callback) => callback(new Error("private save failure")));
    const response = await login().expect(500); problem(response);
    expect(set).toHaveBeenCalledOnce();
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(JSON.stringify([response.body, logs])).not.toMatch(/private (save|destroy) failure/u);
  });

  it("keeps technical database failures distinct from bad credentials and redacts diagnostics", async () => {
    query.mockRejectedValueOnce(Object.assign(new Error("secret driver detail"), { code: "57P03" }));
    const response = await login().expect(503); problem(response);
    expect(JSON.stringify([response.body, logs])).not.toContain("secret driver detail");
    expect(JSON.stringify(logs)).not.toContain(credentials.password);
  });

  it("never reports anonymous success when session recovery or the current-account lookup fails", async () => {
    await login().expect(200);
    query.mockRejectedValueOnce(Object.assign(new Error("private account lookup"), { code: "57P03" }));
    const lookup = await agent.get("/api/v1/auth/session").expect(503); problem(lookup);
    expect(lookup.body).not.toHaveProperty("authenticated");
    vi.spyOn(store, "get").mockImplementationOnce((_id, callback) =>
      callback(Object.assign(new Error("private session recovery"), { code: "57P03" })));
    const recovery = await agent.get("/api/v1/auth/session").expect(503); problem(recovery);
    expect(recovery.body).not.toHaveProperty("authenticated");
    expect(JSON.stringify([lookup.body, recovery.body, logs])).not.toMatch(/private (account lookup|session recovery)/u);
  });

  it("logout destroys only the authenticated session, clears the local cookie and returns an empty 204", async () => {
    await readyToLogout();
    const destroy = vi.spyOn(store, "destroy");
    const response = await logout().expect(204).expect("Cache-Control", "no-store");
    expect(response.text).toBe(""); expect(response.headers["content-type"]).toBeUndefined();
    const removed = response.headers["set-cookie"][0];
    expect(removed).toMatch(/^caferacer\.sid=;/u);
    expect(removed).toContain("Expires=Thu, 01 Jan 1970");
    expect(removed).toContain("Path=/"); expect(removed).toContain("HttpOnly"); expect(removed).toContain("SameSite=Lax");
    expect(removed).not.toMatch(/Domain=|Max-Age=|; Secure/u);
    expect(destroy).toHaveBeenCalledOnce(); expect(await stored()).toEqual({});
    expect((await request(app).get("/api/v1/auth/session").set("Cookie", cookie).expect(200)).body)
      .toEqual({ authenticated: false, user: null });
    problem(await request(app).post("/api/v1/auth/logout").set("Origin", origin).set("Cookie", cookie)
      .set("X-CSRF-Token", token).expect(403));
  });

  it("logout rejects missing, incorrect and foreign CSRF or origin before invalidation or account lookup", async () => {
    await readyToLogout();
    const before = await stored(), destroy = vi.spyOn(store, "destroy"); query.mockClear();
    const foreign = (await request(app).get("/api/v1/auth/csrf")).body.csrfToken;
    for (const value of [undefined, "incorrect", foreign]) {
      const call = agent.post("/api/v1/auth/logout").set("Origin", origin);
      if (value) call.set("X-CSRF-Token", value);
      problem(await call.expect(403));
    }
    problem(await agent.post("/api/v1/auth/logout").set("Origin", "https://attacker.test")
      .set("X-CSRF-Token", token).expect(403));
    expect(destroy).not.toHaveBeenCalled(); expect(query).not.toHaveBeenCalled();
    const id = Object.keys(before)[0]; expect((await stored())[id]).toEqual(before[id]);
    expect((await agent.get("/api/v1/auth/session")).body.authenticated).toBe(true);
  });

  it("logout rejects an anonymous session with valid CSRF as 401 without destroying its context", async () => {
    const before = await stored(), destroy = vi.spyOn(store, "destroy");
    const response = await logout().expect(401); problem(response);
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(destroy).not.toHaveBeenCalled(); expect(query).not.toHaveBeenCalled();
    expect(await stored()).toEqual(before);
    problem(await request(app).post("/api/v1/auth/logout").set("Origin", origin).expect(403));
  });

  it.each(["inactive", "missing", "role"])("logout rechecks %s authentication state and rejects without false success", async state => {
    await readyToLogout();
    if (state === "inactive") row.usr_active = false;
    if (state === "missing") query.mockResolvedValueOnce({ rows: [] });
    if (state === "role") row.usr_administrative_role = "general_administrator";
    const destroy = vi.spyOn(store, "destroy");
    problem(await logout().expect(401)); expect(destroy).not.toHaveBeenCalled();
  });

  it("logout preserves another authenticated session of the same account", async () => {
    await readyToLogout();
    const other = request.agent(app);
    const initial = (await other.get("/api/v1/auth/csrf")).body.csrfToken;
    await other.post("/api/v1/auth/login").set("Origin", origin).set("X-CSRF-Token", initial).send(credentials).expect(200);
    await logout().expect(204);
    expect((await other.get("/api/v1/auth/session").expect(200)).body).toEqual({ authenticated: true, user: context });
    expect(Object.values(await stored()).filter(value => value.user)).toHaveLength(1);
  });

  it.each(["idle", "absolute"])("logout rejects a %s-expired session and its stale CSRF; a refreshed anonymous token still requires login", async mode => {
    await readyToLogout();
    const [id, data] = Object.entries(await stored())[0], now = Date.now();
    data.createdAt = now - ABSOLUTE_LIMIT - 1000;
    data.authenticatedAt = mode === "absolute" ? data.createdAt : now - IDLE_LIMIT - 5000;
    data.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    data.cookie.expires = new Date(now + IDLE_LIMIT).toISOString();
    await new Promise(resolve => store.set(id, data, resolve));
    problem(await logout().expect(403));
    expect((await stored())[id]).toBeUndefined();
    token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    problem(await logout().expect(401));
  });

  it.each([["57P03", 503], ["XX000", 500]])("logout reports destroy failure %s safely without clearing the cookie or retrying", async (code, status) => {
    await readyToLogout();
    const before = await stored();
    const destroy = vi.spyOn(store, "destroy").mockImplementationOnce((_id, callback) =>
      callback(Object.assign(new Error("private logout driver detail"), { code })));
    const response = await logout().expect(status); problem(response);
    expect(response.headers["set-cookie"]).toBeUndefined(); expect(destroy).toHaveBeenCalledOnce();
    expect(await stored()).toEqual(before);
    expect(JSON.stringify([response.body, logs])).not.toContain("private logout driver detail");
    expect((await agent.get("/api/v1/auth/session")).body.authenticated).toBe(true);
  });

  it("logout uses the production __Host- cookie and matching secure removal attributes", async () => {
    const settings = sessionConfiguration({ NODE_ENV: "production", SESSION_SECRET: config.secret,
      APP_ORIGIN: "https://example.test", TRUST_PROXY: "127.0.0.1/32" });
    const production = createApp({ sessionConfig: settings, sessionStore: store });
    const initial = await request(production).get("/api/v1/auth/csrf").set("X-Forwarded-Proto", "https").expect(200);
    const response = await request(production).post("/api/v1/auth/login").set("X-Forwarded-Proto", "https")
      .set("Origin", settings.origin).set("Cookie", initial.headers["set-cookie"][0].split(";")[0])
      .set("X-CSRF-Token", initial.body.csrfToken).send(credentials).expect(200);
    const signed = response.headers["set-cookie"][0].split(";")[0];
    const current = await request(production).get("/api/v1/auth/csrf").set("X-Forwarded-Proto", "https").set("Cookie", signed).expect(200);
    const closed = await request(production).post("/api/v1/auth/logout").set("X-Forwarded-Proto", "https")
      .set("Origin", settings.origin).set("Cookie", signed).set("X-CSRF-Token", current.body.csrfToken).expect(204);
    const removed = closed.headers["set-cookie"][0];
    expect(removed).toMatch(/^__Host-caferacer\.sid=;/u);
    expect(removed).toContain("Secure"); expect(removed).toContain("HttpOnly");
    expect(removed).toContain("SameSite=Lax"); expect(removed).toContain("Path=/");
    expect(removed).not.toMatch(/Domain=|Max-Age=/u);
  });
});
