import { validateRegistration, validateProfile } from "../src/modules/users/users.validation.js";
import request from "supertest";
import session from "express-session";
import argon2 from "argon2";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp as createApp } from "./support/test-app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";
import { sessionConfiguration } from "../src/security/session-config.js";

const origin = "http://localhost:5173";
const config = sessionConfiguration({ SESSION_SECRET: "fictitious-unit-secret-".repeat(3), APP_ORIGIN: origin });
const valid = { name: "Ángela", lastName: "Muñoz 李", phone: "+34 000 123 456",
  email: "  Person@example.test\t", password: "  contraseña ficticia  " };
let store, agent, token, connect, query, release, logs;

beforeEach(async () => {
  logs = [];
  vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
  store = new session.MemoryStore();
  agent = request.agent(createApp({ sessionConfig: config, sessionStore: store }));
  token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.csrfToken;
  // Explicit SQL double; the separate PostgreSQL suite proves actual persistence.
  query = vi.fn().mockResolvedValue({ rows: [{ usr_id: "9223372036854775807" }] });
  release = vi.fn();
  connect = vi.spyOn(pool, "connect").mockResolvedValue({ query, release });
});
afterEach(() => store.clear());
const post = (body, path = "/api/v1/users") => agent.post(path).set("Origin", origin)
  .set("X-CSRF-Token", token).send(body);
const problem = response => {
  expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/u);
  expect(response.body).toMatchObject({ type: "about:blank", status: response.status });
  expect(response.headers["cache-control"]).toBe("no-store");
};

describe("phone validation for registration and profile", () => {
  it.each([["1234567", true], ["+34 600 123 456", true], ["123456789012345", true],
    ["123456", false], ["1234567890123456", false], ["+ 1234567", false], [" 1234567", false],
    ["1234567 ", false], ["12+34567", false], ["123-4567", false], ["(123)4567", false], ["123456a", false], ["123\t4567", false]])("validates %s (valid: %s)", (phone, validPhone) => {
    for (const validate of [() => validateRegistration({ ...valid, phone }), () => validateProfile({ phone })]) {
      if (validPhone) expect(validate().phone).toBe(phone);
      else expect(validate).toThrow();
    }
  });
});

describe("R01F01 / API-49–51,58,61 registration with controlled SQL", () => {
  it("returns only a string id, commits user and zero credit account, without authenticating", async () => {
    const response = await post(valid).expect(201);
    expect(response.body).toEqual({ id: "9223372036854775807" });
    expect(response.headers.location).toBeUndefined();
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(query.mock.calls[0]).toEqual(["BEGIN"]);
    expect(query.mock.calls[1][1].slice(0, 4)).toEqual([valid.name, valid.lastName, valid.phone, "Person@example.test"]);
    const hash = query.mock.calls[1][1][4];
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/u);
    expect(await argon2.verify(hash, valid.password)).toBe(true);
    expect(await argon2.verify(hash, valid.password.trim())).toBe(false);
    expect(query.mock.calls[2][1]).toEqual(["9223372036854775807"]);
    expect(query.mock.calls[3]).toEqual(["COMMIT"]); expect(release).toHaveBeenCalledOnce();
    expect((await agent.get("/api/v1/auth/csrf")).body.csrfToken).toBe(token);
    const sessions = await new Promise((resolve, reject) => store.all((error, rows) => error ? reject(error) : resolve(rows)));
    for (const value of Object.values(sessions)) {
      expect(Object.keys(value).sort()).toEqual(["cookie", "createdAt", "csrfToken"]);
    }
    expect(JSON.stringify(logs)).not.toContain(valid.password);
    expect(JSON.stringify(logs)).not.toContain(hash);
  });

  it.each(Object.keys(valid))("rejects missing, null and wrong-type %s before hashing or SQL", async field => {
    for (const mode of ["missing", null, 25]) {
      const body = { ...valid, [field]: mode }; if (mode === "missing") delete body[field];
      const response = await post(body).expect(422); problem(response);
      expect(response.body.errors).toContainEqual(expect.objectContaining({ source: "body", field: "/" + field,
        code: mode === "missing" ? "required" : "invalid_type" }));
      expect(JSON.stringify(response.body)).not.toContain(valid.password);
    }
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects administrative and unknown fields, with escaped JSON Pointers", async () => {
    for (const field of ["active", "administrativeRole", "managedEstablishmentId", "membership", "id", "a/b~c"]) {
      const response = await post({ ...valid, [field]: "forbidden" }).expect(422);
      expect(response.body.errors).toContainEqual({ source: "body", field: "/" + field.replaceAll("~", "~0").replaceAll("/", "~1"),
        code: "unknown_field", detail: "Propiedad no admitida." });
    }
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects blank contact data, NUL text and malformed email without arbitrary phone formatting", async () => {
    for (const [field, value] of [["name", " \t\n"], ["lastName", ""], ["phone", "\u00a0"],
      ["name", "name\0"], ["email", "not-an-email"], ["email", "person @example.test"]]) {
      const response = await post({ ...valid, [field]: value }).expect(422);
      expect(response.body.errors).toContainEqual(expect.objectContaining({ field: "/" + field, code: "invalid_format" }));
    }
    expect(connect).not.toHaveBeenCalled();
  });

  it("enforces 15–128 Unicode characters without trimming or composition rules", async () => {
    for (const [password, code] of [["a".repeat(14), "too_short"], ["a".repeat(129), "too_long"], ["🔑".repeat(129), "too_long"]]) {
      const response = await post({ ...valid, password }).expect(422);
      expect(response.body.errors).toContainEqual(expect.objectContaining({ field: "/password", code }));
    }
    expect(connect).not.toHaveBeenCalled();
    for (const password of ["a".repeat(15), "a".repeat(128), "🔑".repeat(128), " ".repeat(15)]) {
      await post({ ...valid, password }).expect(201);
    }
  });

  it("distinguishes valid JSON with the wrong shape (422), malformed JSON (400) and media type (415)", async () => {
    for (const raw of ["null", "false", "1", '"text"', "[]"]) {
      const response = await post(raw).set("Content-Type", "application/json").expect(422); problem(response);
      expect(response.body.errors[0]).toMatchObject({ source: "body", field: "", code: "invalid_type" });
    }
    problem(await post('{"name":').set("Content-Type", "application/json").expect(400));
    problem(await post("not JSON").set("Content-Type", "text/plain").expect(415));
    problem(await post(valid, "/api/v1/users?role=admin").expect(400));
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects missing, invalid and foreign CSRF or origin before any user effect", async () => {
    const foreign = (await request(createApp({ sessionConfig: config, sessionStore: store }))
      .get("/api/v1/auth/csrf")).body.csrfToken;
    for (const candidate of [undefined, "incorrect", foreign]) {
      const call = agent.post("/api/v1/users").set("Origin", origin).send(valid);
      if (candidate) call.set("X-CSRF-Token", candidate);
      problem(await call.expect(403));
    }
    problem(await agent.post("/api/v1/users").set("Origin", "https://attacker.test")
      .set("X-CSRF-Token", token).send(valid).expect(403));
    expect(connect).not.toHaveBeenCalled();
  });

  it("maps only the normalized email conflict to 409 and rolls back", async () => {
    query.mockResolvedValueOnce({}).mockRejectedValueOnce(Object.assign(new Error("private detail"),
      { code: "23505", constraint: "usr_email_normalized_uq" }));
    const response = await post(valid).expect(409); problem(response);
    expect(query.mock.calls.at(-1)).toEqual(["ROLLBACK"]);
    expect(release).toHaveBeenCalledOnce();
    expect(JSON.stringify(response.body)).not.toMatch(/usr_|private detail|23505/u);
  });

  it.each(["23505", "57P03"])("keeps unexpected %s technical failures safe and never reports success", async code => {
    const marker = "secret-driver-marker";
    query.mockResolvedValueOnce({}).mockRejectedValueOnce(Object.assign(new Error(marker), { code, constraint: "different_index" }));
    const response = await post(valid).expect(code === "57P03" ? 503 : 500); problem(response);
    expect(query.mock.calls.at(-1)).toEqual(["ROLLBACK"]); expect(release).toHaveBeenCalledOnce();
    expect(JSON.stringify([response.body, logs])).not.toContain(marker);
    expect(JSON.stringify([response.body, logs])).not.toContain(valid.password);
  });

  it("rolls back if the initial credit account fails, on the same connection", async () => {
    query.mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [{ usr_id: "12" }] })
      .mockRejectedValueOnce(new Error("controlled credit failure"));
    await post(valid).expect(500);
    expect(query.mock.calls.map(([sql]) => sql.trim().split(/\s/u)[0])).toEqual(["BEGIN", "INSERT", "INSERT", "ROLLBACK"]);
    expect(connect).toHaveBeenCalledOnce(); expect(release).toHaveBeenCalledOnce();
  });
});
