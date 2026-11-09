import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, sessionKey } from "../../auth/session.js";
import { balanceKey } from "../credits.js";

const user = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };
const emptyHistory = { items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } };
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/cuenta"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);

describe("IF-13 personal balance summary", () => {
  it("waits for verified access and the real balance, then links to the existing credits page", async () => {
    let resolveSession, resolveBalance;
    client.setQueryData(balanceKey(user.id), { balance: 999 });
    const fetch = vi.fn(async path => {
      if (path === "/api/v1/auth/session") return Response.json(authenticated);
      return Response.json(path === "/api/v1/credits/me" ? { balance: 75 } : emptyHistory);
    }).mockImplementationOnce(() => new Promise(resolve => { resolveSession = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveBalance = resolve; }));
    vi.stubGlobal("fetch", fetch); page(); await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(screen.queryByText(/999 créditos/u)).not.toBeInTheDocument();
    await act(async () => { resolveSession(Response.json(authenticated)); });
    expect(await screen.findByText("Cargando tu saldo…")).toBeVisible();
    await act(async () => { resolveBalance(Response.json({ balance: 75 })); });
    expect(await screen.findByText("Saldo disponible: 75 créditos")).toBeVisible();
    expect(client.getQueryData(balanceKey(user.id))).toEqual({ balance: 75 });
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/session", "/api/v1/credits/me"]);
    const link = screen.getByRole("link", { name: "Consultar historial de créditos" });
    expect(link).toHaveAttribute("href", "/cuenta/creditos"); await userEvent.setup().click(link);
    expect(await screen.findByText("Todavía no tienes movimientos de créditos.")).toBeVisible();
  });

  it("shows a simple error and retries the shared balance query explicitly, including a zero balance", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(problem(500))
      .mockResolvedValueOnce(Response.json({ balance: 0 })); vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar tu saldo.");
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument(); expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("link", { name: "Consultar historial de créditos" })).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar saldo" }));
    expect(await screen.findByText("Saldo disponible: 0 créditos")).toBeVisible();
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/session", "/api/v1/credits/me", "/api/v1/credits/me"]);
  });

  it("clears private balances and returns to login when the balance read confirms session expiry", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(problem(401))
      .mockResolvedValue(Response.json(anonymousSession)); vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(client.getQueryData(balanceKey(user.id))).toBeUndefined(); expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
    expect(screen.queryByText(/Saldo disponible:/u)).not.toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/cuenta");
  });
});
