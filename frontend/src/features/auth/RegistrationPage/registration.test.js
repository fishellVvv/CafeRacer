import { describe, expect, it, vi } from "vitest";
import { registerUser, validateRegistration } from "./registration.js";
import { getCsrf } from "../auth.js";

const token = "x".repeat(43);
const values = { name: "Ángela 李", lastName: "Muñoz", phone: "+34 000 123 456",
  email: " Person@example.test ", password: "  contraseña ficticia 🔑  " };
const signal = new AbortController().signal;

describe("API-B02 registration transport without mutation/query caching", () => {
  it("requests the token with same-origin cookies, no-store and cancellation", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ csrfToken: token })); vi.stubGlobal("fetch", fetch);
    expect(await getCsrf({ signal })).toBe(token);
    expect(fetch).toHaveBeenCalledWith("/api/v1/auth/csrf", { signal, credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
  });

  it("sends exactly the five fields, trims only email and accepts a BIGINT string", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ id: "9223372036854775807" }, { status: 201 })); vi.stubGlobal("fetch", fetch);
    await registerUser({ ...values, role: "forbidden" }, { csrfToken: token, signal });
    expect(fetch).toHaveBeenCalledOnce();
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/users");
    expect(options).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", signal,
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": token } });
    expect(JSON.parse(options.body)).toEqual({ ...values, email: "Person@example.test" });
  });

  it.each([{}, { csrfToken: "" }, { csrfToken: "bad" }, { csrfToken: 8 }])("rejects malformed CSRF response %j", async response => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(response)));
    await expect(getCsrf({ signal })).rejects.toMatchObject({ uncertain: false });
  });

  it.each([{ id: 1 }, { id: "0" }, { id: "01" }, { id: "9223372036854775808" }, { id: "1", extra: "private" }])(
    "treats invalid success representation %j as uncertain without retry", async response => {
      const fetch = vi.fn().mockResolvedValue(Response.json(response, { status: 201 })); vi.stubGlobal("fetch", fetch);
      await expect(registerUser(values, { csrfToken: token, signal })).rejects.toMatchObject({ uncertain: true });
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it("maps only allowed field pointers from RFC9457 and discards every server-provided message/value", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ status: 422, detail: "private-marker", errors: [
      { source: "body", field: "/email", detail: "private-marker" },
      { source: "body", field: "/internal", detail: values.password },
      null,
    ] }, { status: 422, headers: { "Content-Type": "application/problem+json" } })));
    try {
      await registerUser(values, { csrfToken: token, signal });
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ status: 422, uncertain: false, fieldErrors: { email: expect.any(String) } });
      expect(Object.keys(error.fieldErrors)).toEqual(["email"]);
      expect(JSON.stringify(error)).not.toContain("private-marker");
      expect(JSON.stringify(error)).not.toContain(values.password);
    }
  });

  it("distinguishes failure before submission from an uncertain lost POST response", async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError("private network details")); vi.stubGlobal("fetch", fetch);
    await expect(getCsrf({ signal })).rejects.toMatchObject({ uncertain: false });
    await expect(registerUser(values, { csrfToken: token, signal })).rejects.toMatchObject({ uncertain: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([['1234567', true], ['+34 600 123 456', true], ['123456789012345', true],
    ['123456', false], ['1234567890123456', false], ['+ 1234567', false], [' 1234567', false],
    ['1234567 ', false], ['12+34567', false], ['123-4567', false], ['(123)4567', false], ['123456a', false], ['123\t4567', false]])("validates the phone %s (valid: %s)", (phone, valid) => {
    expect(Boolean(validateRegistration({ ...values, phone }).phone)).toBe(!valid);
  });

  it("supports Unicode names, formatted phones and 15–128 exact password code points", () => {
    for (const password of ["a".repeat(15), "🔑".repeat(128), " ".repeat(15)]) {
      expect(validateRegistration({ ...values, password })).toEqual({});
    }
    for (const password of ["a".repeat(14), "🔑".repeat(129)]) {
      expect(validateRegistration({ ...values, password })).toHaveProperty("password");
    }
    expect(Object.keys(validateRegistration({ name: " ", lastName: "", phone: "\t", email: "wrong", password: "" })))
      .toEqual(["name", "lastName", "phone", "email", "password"]);
  });
});
