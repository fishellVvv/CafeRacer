import request from "supertest";
import session from "express-session";
import pino from "pino";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createTestApp as createApp } from "./support/test-app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { IDLE_LIMIT } from "../src/security/session-lifetime.js";
import { validateEmailChange } from "../src/modules/users/users.validation.js";

const origin = "http://localhost:5173", path = "/api/v1/users/me/email-change";
const config = sessionConfiguration({ SESSION_SECRET: "fictitious-email-secret-".repeat(3), APP_ORIGIN: origin });
const identity = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const valid = { currentPassword: "  contraseña ficticia 🔑  ", newEmail: "  New.Email+Tag@example.test  " };
let store, app, agent, token, connect, logs;
const post = data => agent.post(path).set("Origin", origin).set("X-CSRF-Token", token).send(data);
const problem = response => {
  expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.body).toMatchObject({ status: response.status, type: "about:blank" });
};

beforeEach(async () => {
  logs = [];
  vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
  store = new session.MemoryStore(); vi.spyOn(store, "touch").mockImplementation((_id, _session, done) => done?.());
  app = createApp({ sessionConfig: config, sessionStore: store }); agent = request.agent(app);
  token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
  const all = await new Promise(resolve => store.all((_error, values) => resolve(values)));
  const [id, value] = Object.entries(all)[0], now = Date.now();
  Object.assign(value, { user: identity, createdAt: now, authenticatedAt: now, lastActivityAt: now });
  value.cookie.expires = new Date(now + IDLE_LIMIT).toISOString();
  await new Promise(resolve => store.set(id, value, resolve));
  connect = vi.spyOn(pool, "connect").mockRejectedValue(new Error("Unexpected database access"));
});
afterEach(() => store.clear());

describe("email-change validation and security before SQL", () => {
  it("trims only email whitespace and preserves password and provider-specific email characters", () => {
    expect(validateEmailChange(valid)).toEqual({ ...valid, newEmail: "New.Email+Tag@example.test" });
  });
  it.each([
    [{}, "/currentPassword", "required"],
    [{ newEmail: valid.newEmail }, "/currentPassword", "required"],
    [{ currentPassword: valid.currentPassword }, "/newEmail", "required"],
    [{ ...valid, currentPassword: null }, "/currentPassword", "invalid_type"],
    [{ ...valid, currentPassword: "short" }, "/currentPassword", "too_short"],
    [{ ...valid, currentPassword: "x".repeat(129) }, "/currentPassword", "too_long"],
    [{ ...valid, newEmail: null }, "/newEmail", "invalid_type"],
    [{ ...valid, newEmail: "wrong" }, "/newEmail", "invalid_format"],
    [{ ...valid, email: "unwanted@example.test" }, "/email", "unknown_field"],
    [{ ...valid, userId: "26" }, "/userId", "unknown_field"],
  ])("rejects invalid/unknown fields with structured 422", async (body, field, code) => {
    const response = await post(body).expect(422); problem(response);
    expect(response.body.errors).toContainEqual(expect.objectContaining({ source: "body", field, code }));
    expect(connect).not.toHaveBeenCalled(); expect(JSON.stringify([response.body, logs])).not.toContain(valid.currentPassword);
  });
  it.each(["null", "[]", "true", '"text"'])("rejects JSON scalar/array %s", async raw => {
    problem(await post(raw).type("json").expect(422)); expect(connect).not.toHaveBeenCalled();
  });
  it("rejects malformed JSON, media type and unexpected query parameters without SQL", async () => {
    problem(await post('{"newEmail":').type("json").expect(400));
    problem(await post("text").type("text").expect(415));
    problem(await agent.post(path + "?id=26").set("Origin", origin).set("X-CSRF-Token", token).send(valid).expect(400));
    expect(connect).not.toHaveBeenCalled();
  });
  it("requires authenticated context after valid anonymous CSRF", async () => {
    const visitor = request.agent(app), csrf = (await visitor.get("/api/v1/auth/csrf")).body.csrfToken;
    problem(await visitor.post(path).set("Origin", origin).set("X-CSRF-Token", csrf).send(valid).expect(401));
    expect(connect).not.toHaveBeenCalled();
  });
  it("denies missing/foreign/invalid CSRF and foreign origins before any credential operation", async () => {
    const before = JSON.stringify(store.sessions);
    for (const candidate of [undefined, "incorrect", "y".repeat(43)]) {
      const call = agent.post(path).set("Origin", origin).send(valid);
      if (candidate) call.set("X-CSRF-Token", candidate);
      problem(await call.expect(403));
    }
    problem(await agent.post(path).set("Origin", "https://attacker.test").set("X-CSRF-Token", token).send(valid).expect(403));
    expect(connect).not.toHaveBeenCalled(); expect(JSON.stringify(store.sessions)).toBe(before);
  });
});
