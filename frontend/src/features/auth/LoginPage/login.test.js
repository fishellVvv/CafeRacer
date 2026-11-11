import { describe, expect, it, vi } from "vitest";
import { loginUser } from "./login.js";
import { getSession } from "../session.js";
import { loginPath, loginReturnPath } from "../auth.js";

const user = { id: "9223372036854775807", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
const credentials = { email: " Person@example.test ", password: "  contraseña ficticia 🔑  " };
const signal = new AbortController().signal, token = "x".repeat(43);

describe("REC-02 returns limited to implemented private pages", () => {
  it("returns to an exact promotional credits path according to the assigned management or administrative read permission", () => {
    const destination = "/gestion/establecimientos/9007199254740993/creditos";
    const manager = { ...user, administrativeRole: "establishment_manager", managedEstablishmentId: "9007199254740993" };
    const search = loginPath(destination).slice("/iniciar-sesion".length);
    expect(loginReturnPath(search, manager)).toBe(destination);
    expect(loginReturnPath(search, { ...user, administrativeRole: "general_administrator" })).toBe(destination);
    for (const context of [user, { ...manager, managedEstablishmentId: "1" }]) {
      expect(loginReturnPath(search, context)).toBe("/cuenta");
    }
    for (const path of [destination + "?confirm=true", destination + "#send", destination + "/", "/gestion/establecimientos/01/creditos",
      "/gestion/establecimientos/9223372036854775808/creditos", "/gestion/establecimientos/%31/creditos", "/gestion/establecimientos/1/../creditos"]) {
      expect(loginReturnPath("?" + new URLSearchParams({ returnTo: path }), manager)).toBe("/cuenta");
    }
  });
  it("returns to event management only for the assigned manager or administrator", () => {
    const destination = "/gestion/establecimientos/9007199254740993/eventos";
    const search = loginPath(destination).slice("/iniciar-sesion".length);
    expect(loginReturnPath(search, { ...user, administrativeRole: "establishment_manager", managedEstablishmentId: "9007199254740993" })).toBe(destination);
    expect(loginReturnPath(search, { ...user, administrativeRole: "general_administrator" })).toBe(destination);
    expect(loginReturnPath(search, { ...user, administrativeRole: "establishment_manager", managedEstablishmentId: "1" })).toBe("/cuenta");
  });
  it("returns to ride management only for the assigned manager or administrator", () => {
    const destination = "/gestion/establecimientos/9007199254740993/salidas";
    const search = loginPath(destination).slice("/iniciar-sesion".length);
    expect(loginReturnPath(search, { ...user, administrativeRole: "establishment_manager", managedEstablishmentId: "9007199254740993" })).toBe(destination);
    expect(loginReturnPath(search, { ...user, administrativeRole: "general_administrator" })).toBe(destination);
    expect(loginReturnPath(search, { ...user, administrativeRole: "establishment_manager", managedEstablishmentId: "1" })).toBe("/cuenta");
  });
  it("round-trips the implemented paths and checks current administrative permissions", () => {
    for (const path of ["/cuenta", "/cuenta/perfil", "/cuenta/creditos", "/cuenta/membresia", "/admin/usuarios", "/admin/membresias", "/admin/creditos"]) {
      const search = loginPath(path).slice("/iniciar-sesion".length);
      expect(new URLSearchParams(search).get("returnTo")).toBe(path);
      expect(loginReturnPath(search, { ...user, administrativeRole: "general_administrator" })).toBe(path);
      for (const administrativeRole of [null, "establishment_manager"]) {
        expect(loginReturnPath(search, { ...user, administrativeRole })).toBe(path.startsWith("/admin/") ? "/cuenta" : path);
      }
    }
  });
  it("rejects external URLs, alternate origins, malformed paths and unimplemented destinations without normalization", () => {
    for (const value of ["https://attacker.test/cu enta", "https://attacker.test/cuenta", "http://localhost:5173/cuenta", "//attacker.test",
      "javascript:alert(1)", "data:text/html,unsafe", "\\attacker.test", "/\\attacker.test", "/cuenta/../admin/usuarios", "/cuenta/./perfil",
      "/cuenta/perfil/", "/CUENTA", "/cuenta?returnTo=//attacker.test", "/cuenta#confirmar", "/%63uenta", "%2Fcuenta",
      "%252Fcuenta", " /cuenta", "/cuenta\n", "/cuenta\0", "/admin", "/cuenta/reservas", "/api/v1/admin/users/1/activate", ""]) {
      const search = "?" + new URLSearchParams({ returnTo: value });
      expect(loginReturnPath(search, { ...user, administrativeRole: "general_administrator" })).toBe("/cuenta");
    }
    for (const search of ["", "?returnTo=/cuenta/perfil&returnTo=/admin/usuarios", "?returnTo=/cuenta/perfil&return%54o=/cuenta/perfil", "?returnTo[]=/cuenta/perfil", "?returnTo=%E0%A4%A"]) {
      expect(loginReturnPath(search, { ...user, administrativeRole: "general_administrator" })).toBe("/cuenta");
    }
    expect(loginPath("//attacker.test")).toBe("/iniciar-sesion?returnTo=%2Fcuenta");
  });
});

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
