import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { balanceKey } from "../../credits.js";
import { membershipKey } from "../../account/membership.js";

const csrf = "x".repeat(43), newCsrf = "y".repeat(43);
const user = { id: "25", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
const credentials = { email: "person@example.test", password: "  contraseña ficticia 🔑  " };
const emptyMembership = { membership: null, pendingRequest: null };
let client;
beforeEach(() => { window.history.replaceState(null, "", "/iniciar-sesion"); client = new QueryClient(); client.setQueryData(["activities", "list", "all"], { items: [] }); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const anonymous = () => Response.json({ authenticated: false, user: null });
const authenticated = () => Response.json({ authenticated: true, user });
const token = value => Response.json({ csrfToken: value ?? csrf });
const problem = (status, detail = "private-marker", errors = []) => Response.json({ status, detail, errors },
  { status, headers: { "Content-Type": "application/problem+json" } });
const page = () => {
  const originalFetch = globalThis.fetch;
  vi.stubGlobal("fetch", (path, options) => path === "/api/v1/me/reservations?page=1&pageSize=100"
    ? Promise.resolve(Response.json({ items: [], pagination: { page: 1, pageSize: 100, hasNextPage: false } })) : originalFetch(path, options));
  return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
};
async function fill() {
  await screen.findByRole("form", { name: "Inicio de sesión" });
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: credentials.email } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: credentials.password } });
}
const submit = () => userEvent.setup().click(screen.getByRole("button", { name: "Iniciar sesión" }));
function setup() {
  const fetch = vi.fn().mockImplementation(async path => {
    if (path === "/api/v1/auth/session") return authenticated();
    if (path === "/api/v1/credits/me") return Response.json({ balance: 0 });
    if (path === "/api/v1/memberships/me") return Response.json(emptyMembership);
    throw new Error("Unexpected request");
  }).mockResolvedValueOnce(anonymous()); vi.stubGlobal("fetch", fetch); page(); return fetch;
}

describe("IF-12 contextual dialog", () => {
  it("opens over the current page and restores focus after close and Escape", async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); this.querySelector("button")?.focus(); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    client.setQueryData(["auth", "session"], { authenticated: false, user: null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(anonymous()));
    window.history.replaceState(null, "", "/"); page();
    const opener = within(document.querySelector("header")).getByRole("link", { name: "Iniciar sesión" });
    const interaction = userEvent.setup();
    await interaction.click(opener);
    let dialog = await screen.findByRole("dialog", { name: "Iniciar sesión" });
    expect(window.location.pathname).toBe("/");
    expect(within(dialog).getByRole("button", { name: "Cerrar inicio de sesión" })).toHaveFocus();
    await interaction.click(within(dialog).getByRole("button", { name: "Cerrar inicio de sesión" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    await interaction.click(opener);
    dialog = await screen.findByRole("dialog", { name: "Iniciar sesión" });
    fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(window.location.pathname).toBe("/");
  });
});

describe("IF-12 with controlled HTTP", () => {
  it.each([
    ["/cuenta", null, "/cuenta"], ["/cuenta/perfil", null, "/cuenta/perfil"],
    ["/cuenta/creditos", null, "/cuenta/creditos"], ["/cuenta/reservas", null, "/cuenta/reservas"],
    ["/cuenta/membresia", null, "/cuenta/membresia"],
    ["/admin/usuarios", "general_administrator", "/admin/usuarios"],
    ["/admin/membresias", "general_administrator", "/admin/membresias"],
    ["/admin/membresias", null, "/cuenta"], ["/admin/membresias", "establishment_manager", "/cuenta"],
    ["/admin/usuarios", null, "/cuenta"], ["/admin/usuarios", "establishment_manager", "/cuenta"],
  ])("returns from anonymous %s with verified role %s to %s without replaying operations", async (requested, administrativeRole, expected) => {
    let loggedIn = false;
    const currentUser = { ...user, administrativeRole };
    const fetch = vi.fn(async (path, options = {}) => {
      if (path === "/api/v1/auth/session") return loggedIn ? Response.json({ authenticated: true, user: currentUser }) : anonymous();
      if (path === "/api/v1/auth/csrf") return token();
      if (path === "/api/v1/auth/login") {
        loggedIn = true;
        // The login response alone cannot grant the administrative return.
        return Response.json({ user: { ...user, administrativeRole: "general_administrator" } });
      }
      if (path === "/api/v1/users/me") return Response.json({ id: user.id, name: user.name, lastName: "Ríos", phone: "+34 000", email: credentials.email });
      if (path === "/api/v1/credits/me") return Response.json({ balance: 0 });
      if (path === "/api/v1/memberships/me") return Response.json({ membership: null, pendingRequest: null });
      if (path === "/api/v1/membership-plans") return Response.json({ items: [
        { code: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00" },
        { code: "quarterly", months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00" },
        { code: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00" },
        { code: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00" },
      ] });
      if (path.startsWith("/api/v1/me/reservations?")) return Response.json({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      if (path.startsWith("/api/v1/credits/me/movements?")) return Response.json({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      if (path.startsWith("/api/v1/admin/users?")) return Response.json({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      if (path.startsWith("/api/v1/admin/membership-requests?")) return Response.json({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
      throw new Error(`Unexpected request: ${options.method ?? "GET"}`);
    });
    vi.stubGlobal("fetch", fetch); window.history.replaceState(null, "", requested); page();
    await fill(); expect(window.location.pathname).toBe("/iniciar-sesion");
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe(requested);
    await submit(); await waitFor(() => expect(window.location.pathname).toBe(expected));
    if (expected === "/cuenta") await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    else if (expected === "/cuenta/perfil") await screen.findByText("+34 000");
    else if (expected === "/cuenta/creditos") await screen.findByText("Todavía no tienes movimientos de créditos.");
    else if (expected === "/cuenta/reservas") await screen.findByText("Todavía no tienes reservas.");
    else if (expected === "/cuenta/membresia") await screen.findByText("No tienes una membresía confirmada.");
    else if (expected === "/admin/membresias") await screen.findByText("No hay solicitudes pendientes en esta página.");
    else await screen.findByText("No hay usuarios en esta página.");
    if (expected === "/cuenta/reservas") {
      const paths = fetch.mock.calls.map(([path]) => path), login = paths.indexOf("/api/v1/auth/login");
      const reservations = paths.findIndex(path => path.startsWith("/api/v1/me/reservations?"));
      expect(reservations).toBeGreaterThan(login);
      expect(paths.slice(login + 1, reservations)).toContain("/api/v1/auth/session");
    }
    expect(fetch.mock.calls.filter(([, options]) => options.method && options.method !== "GET").map(([path]) => path)).toEqual(["/api/v1/auth/login"]);
    if (administrativeRole !== "general_administrator") expect(fetch.mock.calls.some(([path]) => path.startsWith("/api/v1/admin/users"))).toBe(false);
  });

  it.each([
    "?returnTo=https%3A%2F%2Fattacker.test%2Fcuenta", "?returnTo=%2F%2Fattacker.test",
    "?returnTo=%2Fcuenta%2Fperfil&returnTo=%2Fadmin%2Fusuarios",
  ])("uses /cuenta for an unsafe or unsupported return: %s", async search => {
    window.history.replaceState(null, "", "/iniciar-sesion" + search);
    const fetch = setup().mockResolvedValueOnce(token()).mockResolvedValueOnce(Response.json({ user }));
    await fill(); await submit(); await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    expect(window.location.pathname).toBe("/cuenta");
    expect(fetch.mock.calls.filter(([path]) => path === "/api/v1/auth/login")).toHaveLength(1);
  });
  it("checks session before rendering credentials and offers only existing public routes", async () => {
    const fetch = setup(); await screen.findByRole("form");
    expect(screen.getByRole("heading", { name: "Iniciar sesión", level: 1 })).toBeVisible();
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("Correo electrónico")).toHaveAttribute("autocomplete", "username");
    expect(within(screen.getByRole("dialog", { name: "Iniciar sesión" })).getByRole("link", { name: "Regístrate" })).toHaveAttribute("href", "/registro");
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/session"]);
  });
  it("validates locally with associated errors and first-error focus", async () => {
    const fetch = setup(); await screen.findByRole("form"); await submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Revisa los campos indicados");
    expect(screen.getByLabelText("Correo electrónico")).toHaveFocus();
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Contraseña")).toHaveAccessibleDescription();
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("navigates to /cuenta only after verified login and a fresh private entry check, without persistent storage", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const fetch = setup().mockResolvedValueOnce(token()).mockResolvedValueOnce(Response.json({ user })).mockImplementation(async path => {
      if (path === "/api/v1/auth/session") return authenticated();
      if (path === "/api/v1/credits/me") return Response.json({ balance: 0 });
      if (path === "/api/v1/memberships/me") return Response.json(emptyMembership);
      throw new Error("Unexpected request");
    });
    await fill(); await submit();
    expect(await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Resumen", level: 1 })).toHaveFocus();
    expect(window.location.pathname).toBe("/cuenta"); expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/session", "/api/v1/auth/csrf", "/api/v1/auth/login", "/api/v1/auth/session", "/api/v1/auth/session", "/api/v1/credits/me", "/api/v1/memberships/me"]);
    expect(client.getMutationCache().getAll()).toHaveLength(0); expect(client.getQueryCache().getAll().map(query => query.queryKey)).toEqual([["activities", "list", "all"], ["auth", "session"], balanceKey(user.id), membershipKey(user.id), ["private", "parking", user.id, "own-reservations", "upcoming"]]);
    expect(setItem).not.toHaveBeenCalled(); expect(document.body).not.toHaveTextContent(csrf);
    expect(screen.getByRole("button", { name: "Opciones de cuenta de Eva 李" })).toHaveAttribute("aria-expanded", "false");
  });
  it("a private destination rechecks its session on each entry without another login", async () => {
    const fetch = vi.fn().mockImplementation(async path => path === "/api/v1/credits/me" ? Response.json({ balance: 0 }) : path === "/api/v1/memberships/me" ? Response.json(emptyMembership) : authenticated()); vi.stubGlobal("fetch", fetch);
    const first = page(); expect(await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" })).toBeVisible();
    first.unmount(); page(); expect(await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" })).toBeVisible();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/session", "/api/v1/auth/session", "/api/v1/credits/me", "/api/v1/memberships/me", "/api/v1/auth/session", "/api/v1/credits/me", "/api/v1/memberships/me"]);
    expect(screen.queryByLabelText("Contraseña")).not.toBeInTheDocument();
  });
  it.each(["incorrect", "unknown", "inactive"])("shows the identical generic 401 regardless of server details: %s", async kind => {
    setup().mockResolvedValueOnce(token()).mockResolvedValueOnce(problem(401, kind)); await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido iniciar sesión con los datos facilitados.");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("");
    expect(screen.getByLabelText("Correo electrónico")).toHaveValue(credentials.email);
    expect(screen.getByRole("button", { name: "Iniciar sesión" })).toBeEnabled();
    expect(screen.getByRole("alert")).not.toHaveTextContent(kind);
  });
  it("maps 422 fields without exposing server detail", async () => {
    setup().mockResolvedValueOnce(token()).mockResolvedValueOnce(problem(422, "private-marker", [{ source: "body", field: "/email", detail: "private-marker" }]));
    await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los datos de acceso");
    expect(screen.getByLabelText("Correo electrónico")).toHaveFocus();
    expect(screen.getByLabelText("Correo electrónico")).toHaveAttribute("aria-invalid", "true");
    expect(document.body).not.toHaveTextContent("private-marker");
  });
  it("reacquires CSRF only after explicit resubmission and discards the previous token", async () => {
    const fetch = setup().mockResolvedValueOnce(token()).mockResolvedValueOnce(problem(403))
      .mockResolvedValueOnce(token(newCsrf)).mockResolvedValueOnce(Response.json({ user })).mockResolvedValueOnce(authenticated());
    await fill(); await submit(); expect(await screen.findByRole("alert")).toHaveTextContent("seguridad del envío");
    expect(fetch).toHaveBeenCalledTimes(3);
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: credentials.password } }); await submit();
    expect(await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" })).toBeVisible();
    expect(fetch.mock.calls[4][1].headers["X-CSRF-Token"]).toBe(newCsrf);
    expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/auth/login")).toHaveLength(2);
  });
  it("blocks repeated submit events during CSRF, login and the following session check", async () => {
    let resolveToken, resolveLogin, resolveSession;
    const fetch = setup().mockImplementationOnce(() => new Promise(resolve => { resolveToken = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveLogin = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveSession = resolve; }));
    await fill(); const form = screen.getByRole("form"); fireEvent.submit(form); fireEvent.submit(form);
    expect(fetch).toHaveBeenCalledTimes(2); expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
    await act(async () => { resolveToken(token()); }); fireEvent.submit(form); expect(fetch).toHaveBeenCalledTimes(3);
    await act(async () => { resolveLogin(Response.json({ user })); }); fireEvent.submit(form); expect(fetch).toHaveBeenCalledTimes(4);
    await act(async () => { resolveSession(authenticated()); });
    expect(await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" })).toBeVisible();
  });
  it("recovers a lost POST response by reading session, never replaying credentials", async () => {
    const fetch = setup().mockResolvedValueOnce(token()).mockRejectedValueOnce(new TypeError("private-marker"))
      .mockResolvedValueOnce(authenticated());
    await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Comprueba la sesión");
    expect(screen.queryByRole("form")).not.toBeInTheDocument(); expect(fetch).toHaveBeenCalledTimes(3);
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión" }));
    expect(await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" })).toBeVisible();
    expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/auth/login")).toHaveLength(1);
    expect(document.body).not.toHaveTextContent("private-marker");
  });
  it("does not invent authentication when login succeeds but session lookup fails or returns anonymous", async () => {
    const fetch = setup().mockResolvedValueOnce(token()).mockResolvedValueOnce(Response.json({ user }))
      .mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(anonymous());
    await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido comprobar la sesión");
    expect(screen.queryByRole("button", { name: "Opciones de cuenta de Eva 李" })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión" }));
    expect(await screen.findByRole("form")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("No hay una sesión autenticada");
    expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/auth/login")).toHaveLength(1);
  });
  it("retries initial session failure only on demand and aborts pending requests on unmount", async () => {
    let resolveSession;
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockImplementationOnce(() => new Promise(resolve => { resolveSession = resolve; }));
    vi.stubGlobal("fetch", fetch); const view = page();
    expect(await screen.findByRole("button", { name: "Comprobar sesión" })).toBeEnabled();
    expect(fetch).toHaveBeenCalledOnce();
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión" }));
    expect(fetch).toHaveBeenCalledTimes(2);
    view.unmount(); expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => { resolveSession(authenticated()); });
    expect(screen.queryByRole("button", { name: "Opciones de cuenta de Eva 李" })).not.toBeInTheDocument();
  });
  it("connects registration and its success to login via client-side navigation", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(token()).mockResolvedValueOnce(Response.json({ id: "1" }, { status: 201 }))
      .mockResolvedValueOnce(anonymous()); vi.stubGlobal("fetch", fetch);
    client.setQueryData(["auth", "session"], { authenticated: false, user: null });
    window.history.replaceState(null, "", "/registro"); page();
    expect(await within(await screen.findByRole("dialog", { name: "Crear una cuenta" })).findByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/iniciar-sesion");
    for (const [label, value] of [["Nombre", "Eva"], ["Apellidos", "Ríos"], ["Teléfono", "+34000123456"],
      ["Correo electrónico", credentials.email], ["Contraseña", credentials.password]]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await userEvent.setup().click(screen.getByRole("button", { name: "Crear cuenta" }));
    await screen.findByRole("heading", { name: "Cuenta creada" });
    const documentBefore = document;
    await userEvent.setup().click(within(screen.getByRole("dialog", { name: "Crear una cuenta" })).getByRole("link", { name: "Iniciar sesión" }));
    await waitFor(() => expect(window.location.pathname).toBe("/iniciar-sesion"));
    expect(document).toBe(documentBefore); expect(await screen.findByRole("form")).toHaveAccessibleName("Inicio de sesión");
  });
});
