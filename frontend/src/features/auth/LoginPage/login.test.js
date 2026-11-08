import { describe, expect, it, vi } from "vitest";
import { loginUser } from "./login.js";
import { getSession } from "../session.js";

const user = { id: "9223372036854775807", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
const credentials = { email: " Person@example.test ", password: "  contraseña ficticia 🔑  " };
const signal = new AbortController().signal, token = "x".repeat(43);

describe("API-57/59 login transport", () => {
  it("posts exactly email and unchanged password, using cookies, CSRF and no-store without retries", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ user })); vi.stubGlobal("fetch", fetch);
    await loginUser({ ...credentials, role: "ignored" }, { csrfToken: token, signal });
    expect(fetch).toHaveBeenCalledOnce();
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/auth/login");
    expect(options).toMatchObject({ method: "POST", signal, credentials: "same-origin", cache: "no-store",
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": token } });
    expect(JSON.parse(options.body)).toEqual({ email: "Person@example.test", password: credentials.password });
  });
  it.each([null, "establishment_manager", "general_administrator"])("accepts the exact SessionUser representation: %s", async role => {
    const context = { ...user, administrativeRole: role, managedEstablishmentId: role === "establishment_manager" ? "5" : null };
    const fetch = vi.fn().mockResolvedValue(Response.json({ authenticated: true, user: context })); vi.stubGlobal("fetch", fetch);
    expect(await getSession({ signal })).toEqual({ authenticated: true, user: context });
    expect(fetch).toHaveBeenCalledWith("/api/v1/auth/session", { signal, credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
  });
  it.each([
    { authenticated: false, user }, { authenticated: true, user: { ...user, id: 25 } },
    { authenticated: true, user: { ...user, passwordHash: "private" } },
    { authenticated: true, user: { ...user, managedEstablishmentId: "1" } },
    { authenticated: true, user: { ...user, administrativeRole: "owner" } },
  ])("rejects unsafe session representations %j", async data => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(data)));
    await expect(getSession({ signal })).rejects.toMatchObject({ uncertain: false });
  });
  it("accepts only explicit anonymous state and does not invent authentication from a malformed success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ authenticated: false, user: null }))
      .mockResolvedValueOnce(Response.json({ user: { ...user, csrfToken: "private" } })));
    expect(await getSession({ signal })).toEqual({ authenticated: false, user: null });
    await expect(loginUser(credentials, { signal, csrfToken: token })).rejects.toMatchObject({ uncertain: true });
  });
});
