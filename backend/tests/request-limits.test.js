import request from "supertest";
import session from "express-session";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/http/http-error.js";
import { createApp } from "../src/app.js";
import { sessionConfiguration } from "../src/security/session-config.js";
import { memoryRequestLimits } from "./support/request-limits.js";

const failure = () => { throw new HttpError(401, "No se ha podido iniciar sesión con los datos facilitados."); };
const clientError = () => { throw new HttpError(422, "Datos inválidos."); };
const origin = "http://localhost:5173";

describe("API-80 sliding policies with an explicit persistence double", () => {
  it.each([["registration", 20, async () => true], ["registration", 10, clientError], ["login", 30, failure]])("enforces %s IP capacity %i without executing excess actions", async (kind, limit, action) => {
    const limiter = memoryRequestLimits();
    for (let i = 0; i < limit; i++) await limiter.run(kind, "192.0.2.1", `person${i}@example.test`, action).catch(error => { expect(error.status).toBe(kind === "login" ? 401 : 422); });
    const blocked = vi.fn(); await expect(limiter.run(kind, "192.0.2.1", "other@example.test", blocked)).rejects.toMatchObject({ status: 429 });
    expect(blocked).not.toHaveBeenCalled();
  });
  it("email failures are shared across IPs, normalized consistently, and successful logins neither consume nor reset failures", async () => {
    const limiter = memoryRequestLimits();
    for (let i = 0; i < 9; i++) await limiter.run("login", `192.0.2.${i}`, " \tPerson@example.test\n ", failure).catch(() => {});
    await limiter.run("login", "192.0.2.20", "person@example.test", async () => true);
    expect(limiter.snapshot().get("login_failure_email:person@example.test")).toHaveLength(9);
    await expect(limiter.run("login", "192.0.2.21", "PERSON@example.test", failure)).rejects.toMatchObject({ status: 401 });
    const action = vi.fn(); await expect(limiter.run("login", "192.0.2.22", "person@example.test", action)).rejects.toMatchObject({ status: 429 });
    expect(action).not.toHaveBeenCalled();
  });
  it("each registration consumes exactly one independent outcome counter and technical failures consume neither", async () => {
    const limiter = memoryRequestLimits();
    for (let i = 0; i < 19; i++) await limiter.run("registration", "192.0.2.1", null, async () => true);
    for (let i = 0; i < 9; i++) await limiter.run("registration", "192.0.2.1", null, clientError).catch(() => {});
    await expect(limiter.run("registration", "192.0.2.1", null, async () => { throw new Error("technical"); })).rejects.toThrow("technical");
    await limiter.run("registration", "192.0.2.1", null, async () => true);
    expect(limiter.snapshot().get("registration_success_ip:192.0.2.1")).toHaveLength(20);
    expect(limiter.snapshot().get("registration_failure_ip:192.0.2.1")).toHaveLength(9);
  });
  it.each([400, 403, 409, 413, 415, 422])("counts registration %i but not login validation/origin/CSRF errors", async status => {
    const limiter = memoryRequestLimits(), action = () => { throw new HttpError(status, "Rejected"); };
    await expect(limiter.run("registration", "192.0.2.1", null, action)).rejects.toMatchObject({ status });
    await expect(limiter.run("login", "192.0.2.1", "person@example.test", action)).rejects.toMatchObject({ status });
    expect(limiter.snapshot().get("registration_failure_ip:192.0.2.1")).toHaveLength(1);
    expect(limiter.snapshot().get("login_failure_ip:192.0.2.1")).toBeUndefined();
  });
  it("slides individual events out at the exact boundary; blocked requests do not extend the window", async () => {
    let time = 0;
    const limiter = memoryRequestLimits({ clock: () => new Date(time) });
    for (let i = 0; i < 9; i++) await limiter.run("login", "192.0.2.1", "person@example.test", failure).catch(() => {});
    time = 5 * 60000; await limiter.run("login", "192.0.2.1", "person@example.test", failure).catch(() => {});
    time = 15 * 60000 - 1; await expect(limiter.run("login", "192.0.2.1", "person@example.test", async () => true)).rejects.toMatchObject({ status: 429 });
    time++; await limiter.run("login", "192.0.2.1", "person@example.test", async () => true);
    expect(limiter.snapshot().get("login_failure_email:person@example.test")).toHaveLength(1);
  });
  it("registration CSRF and malformed JSON are counted, while 429 remains generic RFC 9457", async () => {
    const limiter = memoryRequestLimits(), store = new session.MemoryStore();
    const app = createApp({ requestLimiter: limiter, sessionStore: store,
      sessionConfig: sessionConfiguration({ SESSION_SECRET: "fictitious-rate-secret-".repeat(3), APP_ORIGIN: origin }) });
    const agent = request.agent(app), token = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    for (let i = 0; i < 5; i++) await agent.post("/api/v1/users").set("Origin", origin).send({}).expect(403);
    for (let i = 0; i < 5; i++) await agent.post("/api/v1/users").set("Origin", origin).set("X-CSRF-Token", token).type("json").send('{"email":').expect(400);
    const response = await agent.post("/api/v1/users").set("Origin", origin).send({}).expect(429);
    expect(response.headers["content-type"]).toMatch(/application\/problem\+json/u);
    expect(response.headers["cache-control"]).toBe("no-store"); expect(response.body).toMatchObject({ status: 429, type: "about:blank" });
    store.clear();
  });
  it.each([false, true])("uses Express trusted-proxy IP identity (trusted=%s)", async trusted => {
    const limiter = memoryRequestLimits(), store = new session.MemoryStore();
    const settings = sessionConfiguration({ SESSION_SECRET: "fictitious-proxy-secret-".repeat(3), APP_ORIGIN: origin });
    if (trusted) settings.trustProxy = "127.0.0.1,::1";
    const app = createApp({ requestLimiter: limiter, sessionStore: store, sessionConfig: settings });
    for (let i = 0; i < 10; i++) await request(app).post("/api/v1/users").set("Origin", origin).set("X-Forwarded-For", "192.0.2.1").send({}).expect(403);
    await request(app).post("/api/v1/users").set("Origin", origin).set("X-Forwarded-For", "192.0.2.2").send({}).expect(trusted ? 403 : 429);
    store.clear();
  });
});
