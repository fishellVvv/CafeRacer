import request from "supertest";
import session from "express-session";
import pino from "pino";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createTestApp as createApp } from "./support/test-app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { IDLE_LIMIT, ABSOLUTE_LIMIT } from "../src/security/session-lifetime.js";

const origin = "http://localhost:5173";
const config = sessionConfiguration({ SESSION_SECRET: "fictitious-profile-secret-".repeat(3), APP_ORIGIN: origin });
const identity = { id: "9223372036854775807", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const row = { usr_id: identity.id, usr_name: "Eva", usr_last_name: "Ríos 李", usr_phone: "+34 (000) 123-456", usr_email: "eva@example.test" };
const profile = { id: identity.id, name: row.usr_name, lastName: row.usr_last_name, phone: row.usr_phone, email: row.usr_email };
let app, store, agent, token, sid, query, sql, release, logs;
const contents = () => new Promise((resolve, reject) => store.all((error, value) => error ? reject(error) : resolve(value)));
const patch = data => agent.patch("/api/v1/users/me").set("Origin", origin).set("X-CSRF-Token", token).send(data);
const problem = response => {
  expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
};
beforeEach(async () => {
  logs = [];
  vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
  store = new session.MemoryStore();
  vi.spyOn(store, "touch").mockImplementation((_id, _value, callback) => callback?.());
  app = createApp({ sessionConfig: config, sessionStore: store }); agent = request.agent(app);
  token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
  const values = await contents(); [sid] = Object.keys(values);
  const now = Date.now() - 120000;
  Object.assign(values[sid], { user: identity, createdAt: now, authenticatedAt: now, lastActivityAt: now });
  values[sid].cookie.expires = new Date(now + IDLE_LIMIT).toISOString();
  await new Promise(resolve => store.set(sid, values[sid], resolve));
  query = vi.spyOn(pool, "query").mockResolvedValue({ rows: [{ ...row }] });
  sql = vi.fn().mockImplementation(async (text, args) => {
    if (text.includes("UPDATE public.users")) return { rows: [{ ...row,
      usr_name: args[3] ?? row.usr_name, usr_last_name: args[4] ?? row.usr_last_name, usr_phone: args[5] ?? row.usr_phone }] };
    return { rows: [], rowCount: 1 };
  });
  release = vi.fn(); vi.spyOn(pool, "connect").mockResolvedValue({ query: sql, release });
});
afterEach(() => store.clear());

describe("API-52/62–64,75 profile with controlled SQL and Store", () => {
  it("GET returns exactly AccountProfile for the session owner and never touches activity or cookies", async () => {
    const before = await contents();
    const response = await agent.get("/api/v1/users/me").expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual(profile); expect(response.headers["set-cookie"]).toBeUndefined();
    expect(query.mock.calls[0][1]).toEqual([identity.id, null, null]);
    expect(query.mock.calls[0][0]).toContain("usr_active=true");
    expect(query.mock.calls[0][0]).not.toContain("password"); expect(await contents()).toEqual(before);
    expect(sql).not.toHaveBeenCalled();
  });

  it.each(["name", "lastName", "phone"])("PATCH accepts only %s, returns the full profile and commits metadata on the same connection", async field => {
    const value = field === "phone" ? "+34 (000) 000-001" : "Nuevo 李";
    const response = await patch({ [field]: value }).expect(200).expect("Cache-Control", "no-store");
    expect(response.body).toEqual({ ...profile, [field]: value });
    expect(sql.mock.calls[0]).toEqual(["BEGIN"]);
    expect(sql.mock.calls[1][1].slice(0, 3)).toEqual([identity.id, null, null]);
    const data = JSON.parse(sql.mock.calls[2][1][0]);
    expect(data.user.name).toBe(field === "name" ? value : profile.name);
    expect(data.lastActivityAt).toBeGreaterThan(data.authenticatedAt);
    expect(sql.mock.calls[2][1][2]).toBe(sid);
    expect(sql.mock.calls[2][0]).toContain("WHERE sid=$3"); expect(sql.mock.calls[2][0]).not.toContain("INSERT");
    expect(sql.mock.calls.at(-1)).toEqual(["COMMIT"]); expect(release).toHaveBeenCalledOnce();
    expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(response.headers["set-cookie"][0]).toContain("SameSite=Lax");
  });

  it("rejects empty bodies, wrong types, blanks, NULs and forbidden fields with structured 422", async () => {
    for (const body of [{}, { name: null }, { phone: 34 }, { name: "  \t" }, { lastName: "bad\0" },
      { id: "26" }, { email: "other@example.test" }, { password: "secret" }, { administrativeRole: "general_administrator" },
      { managedEstablishmentId: "1" }, { active: true }, { balance: 1 }, { membership: true }]) {
      const response = await patch(body).expect(422); problem(response);
      expect(response.body.errors.length).toBeGreaterThan(0); expect(response.body.errors[0].source).toBe("body");
    }
    for (const raw of ["null", "[]", "false"]) problem(await patch(raw).type("json").expect(422));
    problem(await patch('{"name":').type("json").expect(400));
    problem(await patch("text").type("text/plain").expect(415));
    expect(sql).not.toHaveBeenCalled();
  });

  it("rejects query selectors without selecting another user, and preserves public reads bypassing sessions", async () => {
    problem(await agent.get("/api/v1/users/me?id=26").expect(400));
    problem(await agent.patch("/api/v1/users/me?id=26").set("Origin", origin).set("X-CSRF-Token", token).send({ name: "Other" }).expect(400));
    expect(query).not.toHaveBeenCalled(); expect(sql).not.toHaveBeenCalled();
    const load = vi.spyOn(store, "get"); await agent.get("/api/v1/health").expect(200);
    expect(load).not.toHaveBeenCalled();
  });

  it("denies anonymous GET with 401 and PATCH with valid anonymous CSRF with 401", async () => {
    problem(await request(app).get("/api/v1/users/me").expect(401));
    const visitor = request.agent(app), csrf = (await visitor.get("/api/v1/auth/csrf")).body.csrfToken;
    problem(await visitor.patch("/api/v1/users/me").set("Origin", origin).set("X-CSRF-Token", csrf).send({ name: "Other" }).expect(401));
    expect(query).not.toHaveBeenCalled(); expect(sql).not.toHaveBeenCalled();
  });

  it("rejects invalid CSRF or origin before mutation and without modifying the session", async () => {
    const before = await contents();
    for (const csrf of [undefined, "incorrect", "y".repeat(43)]) {
      const call = agent.patch("/api/v1/users/me").set("Origin", origin).send({ name: "Other" });
      if (csrf) call.set("X-CSRF-Token", csrf); problem(await call.expect(403));
    }
    problem(await agent.patch("/api/v1/users/me").set("Origin", "https://attacker.test").set("X-CSRF-Token", token).send({ name: "Other" }).expect(403));
    expect(sql).not.toHaveBeenCalled(); expect(await contents()).toEqual(before);
  });

  it.each(["idle", "absolute"])("a server-side %s expiry denies profile access even if the cookie is still valid", async mode => {
    const data = (await contents())[sid], now = Date.now();
    data.createdAt = now - ABSOLUTE_LIMIT - 1000;
    data.authenticatedAt = mode === "absolute" ? data.createdAt : now - IDLE_LIMIT - 5000;
    data.lastActivityAt = mode === "idle" ? now - IDLE_LIMIT - 1000 : now - 1000;
    await new Promise(resolve => store.set(sid, data, resolve));
    problem(await agent.get("/api/v1/users/me").expect(401));
    problem(await patch({ name: "Other" }).expect(403));
    expect(query).not.toHaveBeenCalled(); expect(sql).not.toHaveBeenCalled();
  });

  it("maps inactive/mismatched ownership to 401, and rolls back an update that matches no authorized row", async () => {
    query.mockResolvedValueOnce({ rows: [] }); problem(await agent.get("/api/v1/users/me").expect(401));
    sql.mockImplementationOnce(async () => ({})).mockResolvedValueOnce({ rows: [] });
    problem(await patch({ name: "Other" }).expect(401));
    expect(sql.mock.calls.at(-1)).toEqual(["ROLLBACK"]); expect(release).toHaveBeenCalledOnce();
  });

  it("technical-session persistence failure rolls back and cannot trigger an implicit UPSERT or cookie", async () => {
    const original = sql.getMockImplementation();
    sql.mockImplementation((text, args) => text.includes("UPDATE public.http_sessions")
      ? Promise.reject(Object.assign(new Error("private persistence marker"), { code: "57P03" })) : original(text, args));
    const before = await contents(), save = vi.spyOn(store, "set");
    const response = await patch({ name: "Changed" }).expect(503); problem(response);
    expect(sql.mock.calls.at(-1)).toEqual(["ROLLBACK"]); expect(response.headers["set-cookie"]).toBeUndefined();
    expect(save).not.toHaveBeenCalled(); expect(await contents()).toEqual(before);
    expect(JSON.stringify([logs, response.body])).not.toContain("private persistence marker");
  });

  it("GET database failures remain safe errors rather than exposing cached identity or driver diagnostics", async () => {
    query.mockRejectedValueOnce(Object.assign(new Error("private profile lookup marker"), { code: "57P03" }));
    const response = await agent.get("/api/v1/users/me").expect(503); problem(response);
    expect(response.body).not.toHaveProperty("id"); expect(response.body).not.toHaveProperty("email");
    expect(JSON.stringify([response.body, logs])).not.toContain("private profile lookup marker");
  });
});
