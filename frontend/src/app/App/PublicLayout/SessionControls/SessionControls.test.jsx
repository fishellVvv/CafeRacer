import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../App.jsx";
import { sessionKey } from "../../../../features/auth/session.js";

const user = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user }, anonymous = { authenticated: false, user: null };
const csrf = "x".repeat(43), nextCsrf = "y".repeat(43);
const token = value => Response.json({ csrfToken: value ?? csrf });
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
beforeEach(() => {
  client = new QueryClient(); client.setQueryData(sessionKey, authenticated);
  window.history.replaceState(null, "", "/iniciar-sesion");
});
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
const nav = () => within(screen.getByRole("navigation", { name: "Navegación principal" }));
const logout = () => userEvent.setup().click(nav().getByRole("button", { name: "Cerrar sesión" }));

describe("L-01 shared session and visual logout", () => {
  it("shows logout to authenticated users, then confirms 204, purges private state and updates both login and navigation", async () => {
    const persist = vi.spyOn(Storage.prototype, "setItem");
    const fetch = vi.fn().mockResolvedValueOnce(token()).mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    client.setQueryData(["private", "profile"], "private-marker");
    client.setQueryData(["establishments", "list"], { items: [] });
    page(); expect(nav().queryByRole("link", { name: "Iniciar sesión" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
    await logout(); expect(await screen.findByText("Sesión cerrada.")).toHaveFocus();
    expect(nav().getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/iniciar-sesion");
    expect(nav().getByRole("link", { name: "Crear cuenta" })).toBeVisible();
    expect(screen.getByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(screen.queryByText("Hola, Eva.")).not.toBeInTheDocument();
    expect(client.getQueryData(sessionKey)).toEqual(anonymous);
    expect(client.getQueryData(["private", "profile"])).toBeUndefined();
    expect(client.getQueryData(["establishments", "list"])).toEqual({ items: [] });
    expect(window.location.pathname).toBe("/iniciar-sesion");
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/csrf", "/api/v1/auth/logout"]);
    expect(fetch.mock.calls[1][1]).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": csrf } });
    expect(persist).not.toHaveBeenCalled(); expect(JSON.stringify(client.getQueryData(sessionKey))).not.toContain(csrf);
  });
  it("prevents repeated actions during token acquisition and logout without replaying POST", async () => {
    let resolveToken, resolveLogout;
    const fetch = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveToken = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveLogout = resolve; }));
    vi.stubGlobal("fetch", fetch); page(); const button = nav().getByRole("button", { name: "Cerrar sesión" });
    fireEvent.click(button); fireEvent.click(button); expect(fetch).toHaveBeenCalledOnce(); expect(button).toBeDisabled();
    await act(async () => { resolveToken(token()); }); fireEvent.click(button); expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => { resolveLogout(new Response(null, { status: 204 })); });
    expect(await screen.findByText("Sesión cerrada.")).toBeVisible(); expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("a failed token request neither sends logout nor falsely removes authentication", async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("private-marker")); vi.stubGlobal("fetch", fetch); page(); await logout();
    expect(await screen.findByRole("alert")).toHaveTextContent("preparar el cierre");
    expect(nav().getByRole("button", { name: "Cerrar sesión" })).toBeEnabled();
    expect(client.getQueryData(sessionKey)).toEqual(authenticated); expect(fetch).toHaveBeenCalledOnce();
    expect(document.body).not.toHaveTextContent("private-marker");
  });
  it("CSRF rejection rechecks state but leaves authenticated data intact and gets a fresh token on explicit retry", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(token()).mockResolvedValueOnce(problem(403))
      .mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(token(nextCsrf))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch); client.setQueryData(["private", "profile"], "kept"); page(); await logout();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha confirmado el cierre");
    expect(client.getQueryData(["private", "profile"])).toBe("kept"); expect(fetch).toHaveBeenCalledTimes(3);
    await logout(); expect(await screen.findByText("Sesión cerrada.")).toBeVisible();
    expect(fetch.mock.calls[4][1].headers["X-CSRF-Token"]).toBe(nextCsrf);
  });
  it.each([401, 403])("expired/missing authentication after %s rechecks to anonymous, without claiming a confirmed logout", async status => {
    const fetch = vi.fn().mockResolvedValueOnce(token()).mockResolvedValueOnce(problem(status)).mockResolvedValueOnce(Response.json(anonymous));
    vi.stubGlobal("fetch", fetch); client.setQueryData(["private", "profile"], "expired"); page(); await logout();
    expect(await screen.findByText("La sesión ya no está activa.")).toBeVisible();
    expect(screen.queryByText("Sesión cerrada.")).not.toBeInTheDocument();
    expect(nav().getByRole("link", { name: "Iniciar sesión" })).toBeVisible();
    expect(client.getQueryData(["private", "profile"])).toBeUndefined();
  });
  it.each([true, false])("uncertain logout hides private state; GET-only recovery establishes authenticated=%s without another POST", async active => {
    const fetch = vi.fn().mockResolvedValueOnce(token()).mockRejectedValueOnce(new TypeError("private-marker"))
      .mockResolvedValueOnce(Response.json(active ? authenticated : anonymous));
    vi.stubGlobal("fetch", fetch); client.setQueryData(["private", "profile"], "previous"); page(); await logout();
    await waitFor(() => expect(nav().getByRole("button", { name: "Comprobar acceso" })).toBeEnabled());
    expect(screen.queryByText("Hola, Eva.")).not.toBeInTheDocument();
    expect(screen.queryByText("Sesión cerrada.")).not.toBeInTheDocument();
    expect(client.getQueryData(sessionKey)).toBeNull(); expect(client.getQueryData(["private", "profile"])).toBeUndefined();
    await userEvent.setup().click(nav().getByRole("button", { name: "Comprobar acceso" }));
    await waitFor(() => expect(client.getQueryData(sessionKey)?.authenticated).toBe(active));
    expect(fetch.mock.calls.filter(([path]) => path === "/api/v1/auth/logout")).toHaveLength(1);
  });
});
