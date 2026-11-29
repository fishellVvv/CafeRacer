import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { balanceKey, movementsKey } from "../../credits.js";

const user = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };
const movement = { id: "9223372036854775807", occurredAt: "2030-03-02T08:00:00.456Z", operationType: "promotional_transfer",
  direction: "credit", amount: 25, balanceAfter: 75, concept: "Promoción de bienvenida", origin: "human", reasonType: null, comment: null,
  details: { membershipPeriodId: null, allocationMonth: null, reservationId: null, originalConsumptionId: null,
    transferOperationId: "5ce908f3-2c51-4c33-806b-077521095a92", establishmentId: "1", recipientId: user.id } };
const history = (items = [movement], page = 1, hasNextPage = false) => ({ items, pagination: { page, pageSize: 20, hasNextPage } });
const problem = status => Response.json({ status, detail: "SELECT private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
const balanceText = value => (_, element) => element.tagName === "P" && element.textContent === `${value} créditos`;
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/cuenta/creditos"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
function http(credits = async path => Response.json(path === "/api/v1/credits/me" ? { balance: 75 } : history())) {
  const fetch = vi.fn(async path => path === "/api/v1/auth/session" ? Response.json(authenticated) : credits(path));
  vi.stubGlobal("fetch", fetch); return fetch;
}

describe("IF-16 personal credits with controlled HTTP", () => {
  it("waits for verified access, then loads real data and exposes the active account navigation", async () => {
    let resolveSession;
    client.setQueryData(sessionKey, authenticated);
    client.setQueryData(balanceKey(user.id), { balance: 999 });
    client.setQueryData(movementsKey(user.id, 1), history([{ ...movement, concept: "Old private marker" }]));
    const fetch = http().mockImplementationOnce(() => new Promise(resolve => { resolveSession = resolve; }));
    page(); await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(screen.queryByText("Old private marker")).not.toBeInTheDocument();
    expect(screen.queryByText(balanceText(999))).not.toBeInTheDocument();
    await act(async () => { resolveSession(Response.json(authenticated)); });
    expect(await screen.findByText(movement.concept)).toBeVisible();
    expect(within(screen.getByRole("region", { name: "Saldo disponible" })).getByText(balanceText(75))).toBeVisible();
    const item = within(screen.getByRole("listitem"));
    expect(item.getByText("25 créditos")).toBeVisible(); expect(item.getByText("Abono")).toBeVisible();
    expect(item.getByText("75 créditos")).toBeVisible();
    expect(document.querySelector("time")).toHaveAttribute("datetime", movement.occurredAt);
    expect(document.querySelector("time")).toHaveTextContent(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/u);
    expect(screen.getByRole("link", { name: "Créditos", exact: true })).toHaveAttribute("aria-current", "page");
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/session", "/api/v1/credits/me", "/api/v1/credits/me/movements?page=1&pageSize=20"]);
    for (const [, options] of fetch.mock.calls) expect(options).toMatchObject({ credentials: "same-origin", cache: "no-store", signal: expect.any(AbortSignal) });
  });

  it("opens credits from the existing account navigation", async () => {
    http(); window.history.replaceState(null, "", "/cuenta"); page();
    await userEvent.setup().click(within(await screen.findByRole("navigation", { name: "Navegación de Mi cuenta" })).getByRole("link", { name: "Créditos", exact: true }));
    expect(await screen.findByText(movement.concept)).toBeVisible(); expect(window.location.pathname).toBe("/cuenta/creditos");
  });

  it("retains distinct concepts and does not repeat a concept identical to the operation type", async () => {
    http(async path => Response.json(path === "/api/v1/credits/me" ? { balance: 75 } : history([
      movement, { ...movement, id: "24", concept: "Transferencia promocional" },
    ])));
    page();
    expect(await screen.findByText(movement.concept)).toBeVisible();
    const items = screen.getAllByRole("listitem");
    expect(within(items[1]).queryByText("Transferencia promocional", { exact: true })).not.toBeInTheDocument();
    expect(within(items[1]).getByText("Transferencia promocional · Manual")).toBeVisible();
  });

  it("uses API pagination to advance and return, displaying charges and disabling unavailable controls", async () => {
    const debit = { ...movement, id: "24", concept: "Reserva de aparcamiento", direction: "debit", operationType: "reservation_consumption", amount: 10, balanceAfter: 65 };
    http(async path => Response.json(path === "/api/v1/credits/me" ? { balance: 65 }
      : path.includes("page=2&") ? history([debit], 2) : history([movement], 1, true)));
    page(); await screen.findByText(movement.concept);
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Anterior" })).toHaveTextContent("<");
    expect(screen.getByRole("button", { name: "Siguiente" })).toHaveTextContent(">");
    await userEvent.setup().click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText(debit.concept)).toBeVisible(); expect(screen.getByText("Cargo")).toBeVisible();
    expect(screen.queryByText(movement.concept)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Anterior" }));
    expect(await screen.findByText(movement.concept)).toBeVisible(); expect(screen.getByText("Página 1")).toBeVisible();
  });

  it("shows loading, retries failures only on demand and handles zero balance and empty history", async () => {
    let resolveBalance, resolveMovements, retry = false;
    const fetch = http(path => retry ? Promise.resolve(Response.json(path === "/api/v1/credits/me" ? { balance: 0 } : history([])))
      : new Promise(resolve => { if (path === "/api/v1/credits/me") resolveBalance = resolve; else resolveMovements = resolve; }));
    page(); expect(await screen.findByText("Cargando tu saldo…")).toBeVisible(); expect(screen.getByText("Cargando tus movimientos…")).toBeVisible();
    await act(async () => { resolveBalance(problem(500)); resolveMovements(problem(500)); });
    await screen.findByRole("button", { name: "Reintentar historial" });
    expect(fetch).toHaveBeenCalledTimes(3); expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    retry = true;
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar saldo" }));
    expect(await screen.findByText(balanceText(0))).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar historial" }));
    expect(await screen.findByText("Todavía no tienes movimientos de créditos.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled(); expect(fetch).toHaveBeenCalledTimes(5);
  });

  it("rejects malformed balances and movements instead of displaying invalid financial data", async () => {
    http(async path => Response.json(path === "/api/v1/credits/me" ? { balance: -1 } : history([{ ...movement, amount: "private-marker" }])));
    page(); expect(await screen.findByRole("button", { name: "Reintentar historial" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Reintentar saldo" })).toBeVisible();
    expect(screen.queryByText(movement.concept)).not.toBeInTheDocument(); expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it.each(["balance", "movements"])("clears private data and returns to login on an authoritative %s 401", async target => {
    let expired = false;
    const fetch = vi.fn(async path => {
      if (path === "/api/v1/auth/session") return Response.json(expired ? anonymousSession : authenticated);
      if ((path === "/api/v1/credits/me") === (target === "balance")) { expired = true; return problem(401); }
      return Response.json(path === "/api/v1/credits/me" ? { balance: 75 } : history());
    }); vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/cuenta/creditos");
    expect(client.getQueryData(balanceKey(user.id))).toBeUndefined(); expect(client.getQueryData(movementsKey(user.id, 1))).toBeUndefined();
    expect(screen.queryByText(movement.concept)).not.toBeInTheDocument();
  });

  it.each(["logout", "change"])("cancels both reads and ignores late financial responses after session %s", async transition => {
    const other = { authenticated: true, user: { ...user, id: "26", name: "Otro titular" } };
    let current = authenticated;
    const pending = [];
    const fetch = vi.fn(async (path, options) => {
      if (path === "/api/v1/auth/session") return Response.json(current);
      if (current === authenticated) return new Promise(resolve => { pending.push({ path, signal: options.signal, resolve }); });
      return Response.json(path === "/api/v1/credits/me" ? { balance: 0 } : history([]));
    }); vi.stubGlobal("fetch", fetch); page(); await waitFor(() => expect(pending).toHaveLength(2));
    current = transition === "logout" ? anonymousSession : other;
    await act(async () => { await replaceSession(client, current); });
    expect(pending.every(request => request.signal.aborted)).toBe(true);
    await act(async () => { for (const request of pending) request.resolve(Response.json(request.path === "/api/v1/credits/me" ? { balance: 999 } : history())); });
    await waitFor(() => {
      expect(client.getQueryData(balanceKey(user.id))).toBeUndefined(); expect(client.getQueryData(movementsKey(user.id, 1))).toBeUndefined();
    });
    expect(screen.queryByText(movement.concept)).not.toBeInTheDocument(); expect(screen.queryByText(balanceText(999))).not.toBeInTheDocument();
    if (transition === "logout") await screen.findByRole("form", { name: "Inicio de sesión" });
    else {
      await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
      expect(await screen.findByText(balanceText(0))).toBeVisible();
      expect(client.getQueryData(balanceKey(other.user.id))).toEqual({ balance: 0 });
    }
  });
});
