import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";

const csrf = "x".repeat(43), freshCsrf = "y".repeat(43);
const values = { name: "Ángela 李", lastName: "Muñoz", phone: "+34 000 123 456", email: "person@example.test", password: "  contraseña ficticia 🔑  " };
const labels = { name: "Nombre", lastName: "Apellidos", phone: "Teléfono", email: "Correo electrónico", password: "Contraseña" };
let client;
beforeEach(() => {
  window.history.replaceState(null, "", "/registro");
  client = new QueryClient(); client.setQueryData(["activities", "list", "all"], { items: [] });
  // This feature suite uses a known anonymous header; shared-session HTTP is tested separately.
  client.setQueryData(["auth", "session"], { authenticated: false, user: null });
});
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
async function fill(overrides = {}) {
  await screen.findByRole("form", { name: "Registro de usuario" });
  for (const [name, value] of Object.entries({ ...values, ...overrides })) {
    fireEvent.change(screen.getByLabelText(labels[name]), { target: { value } });
  }
}
const submit = async () => userEvent.setup().click(await screen.findByRole("button", { name: "Crear cuenta" }));
const response = (status, errors = []) => Response.json({ type: "about:blank", status, title: "private-marker", detail: "SELECT private-marker", errors },
  { status, headers: { "Content-Type": "application/problem+json" } });
const mockCsrf = () => Response.json({ csrfToken: csrf });

describe("IF-11 registration with controlled HTTP responses", () => {
  it("renders in the public layout, labels required fields and links only to existing routes", async () => {
    vi.stubGlobal("fetch", vi.fn()); page();
    expect(await screen.findByRole("heading", { name: "Crear una cuenta", level: 1 })).toBeVisible();
    expect(screen.getByRole("dialog", { name: "Crear una cuenta" })).toContainElement(screen.getByRole("form", { name: "Registro de usuario" }));
    const header = document.querySelector("header");
    expect(within(header).queryByRole("link", { name: "Crear cuenta", hidden: true })).not.toBeInTheDocument();
    for (const [name, label] of Object.entries(labels)) {
      expect(screen.getByLabelText(label)).toBeRequired();
      expect(screen.getByLabelText(label)).toHaveAttribute("name", name);
    }
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Teléfono")).toHaveAttribute("type", "tel");
    const destinations = ["/", "/registro", "/iniciar-sesion", "/establecimientos", "/rutas", "/agenda", "/merchandising", "/aparcamiento", "#contenido",
      "https://www.instagram.com/", "https://www.youtube.com/", "https://www.facebook.com/"];
    for (const link of screen.getAllByRole("link")) expect(destinations).toContain(link.getAttribute("href"));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("validates before HTTP, associates errors and focuses the first invalid field", async () => {
    vi.stubGlobal("fetch", vi.fn()); page(); await submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Revisa los campos indicados");
    expect(screen.getByLabelText("Nombre")).toHaveFocus();
    for (const label of Object.values(labels)) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription();
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("confirms registration and opens login without authentication or stored credentials", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const fetch = vi.fn().mockResolvedValueOnce(mockCsrf()).mockResolvedValueOnce(Response.json({ id: "25" }, { status: 201 }));
    vi.stubGlobal("fetch", fetch); page(); await fill(); await submit();
    const login = await screen.findByRole("dialog", { name: "Iniciar sesión" });
    expect(within(login).getByText(/Todavía no has iniciado sesión/u)).toBeVisible();
    expect(screen.queryByRole("form", { name: "Registro de usuario" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Explorar establecimientos" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/iniciar-sesion");
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/csrf", "/api/v1/users"]);
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(values);
    expect(client.getMutationCache().getAll()).toHaveLength(0); expect(client.getQueryCache().getAll().map(query => query.queryKey)).toEqual([["activities", "list", "all"], ["auth", "session"]]);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("preserves returnTo and the public background after direct registration", async () => {
    window.history.replaceState(null, "", "/registro?returnTo=%2Faparcamiento");
    const fetch = vi.fn().mockResolvedValueOnce(mockCsrf()).mockResolvedValueOnce(Response.json({ id: "25" }, { status: 201 }));
    vi.stubGlobal("fetch", fetch); page(); await fill(); await submit();
    const login = await screen.findByRole("dialog", { name: "Iniciar sesión" });
    expect(within(login).getByText(/Tu cuenta se ha creado correctamente/u)).toBeVisible();
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/aparcamiento");
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/csrf", "/api/v1/users"]);
    await userEvent.setup().click(within(login).getByRole("button", { name: "Cerrar inicio de sesión" }));
    expect(window.location.pathname).toBe("/");
  });

  it("returns to contextual login after registration from the header", async () => {
    window.history.replaceState(null, "", "/establecimientos");
    vi.stubGlobal("fetch", vi.fn(async path => path === "/api/v1/auth/csrf" ? mockCsrf()
      : path === "/api/v1/users" ? Response.json({ id: "25" }, { status: 201 }) : Response.json({ items: [] })));
    page(); const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Menú principal" }));
    await user.click(await screen.findByRole("link", { name: "Iniciar sesión" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Iniciar sesión" })).getByRole("link", { name: "Regístrate" }));
    await fill(); await submit();
    const login = await screen.findByRole("dialog", { name: "Iniciar sesión" });
    expect(within(login).getByText(/Todavía no has iniciado sesión/u)).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(window.location.pathname).toBe("/establecimientos");
  });

  it("prevents duplicate submit events during token acquisition and POST, with no automatic retry", async () => {
    let resolveCsrf, resolvePost;
    const fetch = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveCsrf = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { resolvePost = resolve; }));
    vi.stubGlobal("fetch", fetch); page(); await fill();
    const form = screen.getByRole("form");
    fireEvent.submit(form); fireEvent.submit(form);
    expect(fetch).toHaveBeenCalledOnce(); expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
    expect(form).toHaveAttribute("aria-busy", "true"); expect(screen.getByLabelText("Contraseña")).toHaveValue("");
    await act(async () => { resolveCsrf(mockCsrf()); });
    fireEvent.submit(form); expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => { resolvePost(Response.json({ id: "1" }, { status: 201 })); });
    expect(await screen.findByRole("dialog", { name: "Iniciar sesión" })).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("maps safe 422 errors to fields, retains non-secret inputs and clears the password", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(mockCsrf()).mockResolvedValueOnce(response(422, [
      { source: "body", field: "/phone", detail: "private-marker" },
    ])));
    page(); await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los datos del formulario");
    expect(screen.getByLabelText("Teléfono")).toHaveFocus();
    expect(screen.getByLabelText("Teléfono")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Nombre")).toHaveValue(values.name);
    expect(screen.getByLabelText("Contraseña")).toHaveValue("");
    expect(document.body).not.toHaveTextContent("private-marker");
    expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeEnabled();
  });

  it("presents duplicate email 409 accessibly and offers the implemented login route", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(mockCsrf()).mockResolvedValueOnce(response(409)));
    page(); await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("ese correo electrónico");
    expect(screen.getByLabelText("Correo electrónico")).toHaveFocus();
    expect(screen.getByLabelText("Correo electrónico")).toHaveAccessibleDescription("Ya existe una cuenta con este correo electrónico.");
    expect(within(screen.getByRole("dialog", { name: "Crear una cuenta" })).getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/iniciar-sesion");
  });

  it("recovers CSRF only on the next explicit submission and never replays the rejected mutation", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(mockCsrf()).mockResolvedValueOnce(response(403))
      .mockResolvedValueOnce(Response.json({ csrfToken: freshCsrf })).mockResolvedValueOnce(Response.json({ id: "2" }, { status: 201 }));
    vi.stubGlobal("fetch", fetch); page(); await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("seguridad del envío");
    expect(fetch).toHaveBeenCalledTimes(2);
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: values.password } });
    await submit(); expect(await screen.findByRole("dialog", { name: "Iniciar sesión" })).toBeVisible();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/csrf", "/api/v1/users", "/api/v1/auth/csrf", "/api/v1/users"]);
    expect(fetch.mock.calls[3][1].headers["X-CSRF-Token"]).toBe(freshCsrf);
  });

  it("can recover an initial connection failure without sending POST until another explicit submit", async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("private-marker")).mockResolvedValueOnce(mockCsrf())
      .mockResolvedValueOnce(Response.json({ id: "3" }, { status: 201 }));
    vi.stubGlobal("fetch", fetch); page(); await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa la conexión");
    expect(fetch).toHaveBeenCalledOnce(); expect(document.body).not.toHaveTextContent("private-marker");
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: values.password } });
    await submit(); expect(await screen.findByRole("dialog", { name: "Iniciar sesión" })).toBeVisible();
  });

  it.each(["network", "server", "malformed"])("does not retry or claim failure without effects for uncertain POST outcome: %s", async mode => {
    const fetch = vi.fn().mockResolvedValueOnce(mockCsrf());
    if (mode === "network") fetch.mockRejectedValueOnce(new TypeError("private-marker"));
    else fetch.mockResolvedValueOnce(mode === "server" ? response(503) : Response.json({ id: 3 }, { status: 201 }));
    vi.stubGlobal("fetch", fetch); page(); await fill(); await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("La cuenta podría haberse creado");
    expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeDisabled();
    fireEvent.submit(screen.getByRole("form")); expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("Contraseña")).toHaveValue(""); expect(document.body).not.toHaveTextContent("private-marker");
    expect(client.getMutationCache().getAll()).toHaveLength(0);
  });

  it("aborts an in-flight request on unmount without keeping a token across page instances", async () => {
    let resolveCsrf;
    const fetch = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveCsrf = resolve; }))
      .mockResolvedValueOnce(mockCsrf()).mockResolvedValueOnce(Response.json({ id: "1" }, { status: 201 }));
    vi.stubGlobal("fetch", fetch); const view = page(); await fill(); fireEvent.submit(screen.getByRole("form"));
    const signal = fetch.mock.calls[0][1].signal;
    view.unmount(); expect(signal.aborted).toBe(true);
    await act(async () => { resolveCsrf(mockCsrf()); });
    expect(fetch).toHaveBeenCalledOnce();
    page(); await fill(); await submit(); expect(await screen.findByRole("dialog", { name: "Iniciar sesión" })).toBeVisible();
    expect(fetch.mock.calls[1][0]).toBe("/api/v1/auth/csrf");
  });

  it("reaches registration from the login page through client navigation", async () => {
    vi.stubGlobal("fetch", vi.fn(async path => Response.json(path === "/api/v1/auth/session"
      ? { authenticated: false, user: null } : { items: [] })));
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    window.history.replaceState(null, "", "/establecimientos"); page();
    const documentBefore = window.document;
    const browser = userEvent.setup();
    const menu = screen.getByRole("button", { name: "Menú principal" });
    await browser.click(menu);
    await browser.click(await within(menu.closest("header")).findByRole("link", { name: "Iniciar sesión" }));
    expect(window.location.pathname).toBe("/establecimientos");
    await browser.click(await within(await screen.findByRole("dialog", { name: "Iniciar sesión" })).findByRole("link", { name: "Regístrate" }));
    const registration = await screen.findByRole("dialog", { name: "Crear una cuenta" });
    expect(window.location.pathname).toBe("/establecimientos"); expect(window.document).toBe(documentBefore);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await browser.click(within(registration).getByRole("link", { name: "Iniciar sesión" }));
    const login = await screen.findByRole("dialog", { name: "Iniciar sesión" });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await browser.click(within(login).getByRole("link", { name: "Regístrate" }));
    const reopened = await screen.findByRole("dialog", { name: "Crear una cuenta" });
    fireEvent(reopened, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/establecimientos");
    expect(within(menu.closest("header")).getByRole("link", { name: "Iniciar sesión" })).toHaveFocus();
  });
});
