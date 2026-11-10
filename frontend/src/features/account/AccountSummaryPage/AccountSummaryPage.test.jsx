import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { balanceKey } from "../../credits.js";
import { membershipKey } from "../membership.js";

const user = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };
const emptyHistory = { items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } };
const ownPath = "/api/v1/memberships/me", emptyMembership = { membership: null, pendingRequest: null };
const period = { id: "80", plan: "monthly", startDate: "2030-10-01", endDate: "2030-11-01" };
const future = { id: "81", plan: "annual", startDate: "2030-11-01", endDate: "2031-11-01" };
const active = { id: "12", active: true, currentPeriod: period, latestPeriod: future };
const pending = { id: "82", plan: "semiannual", status: "pending", requestedAt: "2030-10-15T08:00:00.000Z",
  conditionsVersion: 1, acceptedVersion: 1, conditionsUpdatedAt: null, acceptedAt: "2030-10-15T08:00:00.000Z",
  conditions: { months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00", referenceDate: "2030-10-15", endDate: "2031-04-01", estimatedAmountEur: "44.39" }, requiresAcceptance: false };
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/cuenta"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
const membershipSection = () => within(screen.getByRole("region", { name: "Membresía" }));
function http(handler = () => Response.json(emptyMembership)) {
  const fetch = vi.fn(async (path, options) => {
    if (path === "/api/v1/auth/session") return Response.json(authenticated);
    if (path === ownPath) return handler(path, options);
    if (path === "/api/v1/credits/me") return Response.json({ balance: 75 });
    if (path.startsWith("/api/v1/credits/me/movements?")) return Response.json(emptyHistory);
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}

describe("IF-13 personal balance summary", () => {
  it("waits for verified access and the real balance, then links to the existing credits page", async () => {
    let resolveSession, resolveBalance;
    client.setQueryData(balanceKey(user.id), { balance: 999 });
    const fetch = vi.fn(async path => {
      if (path === "/api/v1/auth/session") return Response.json(authenticated);
      return Response.json(path === "/api/v1/credits/me" ? { balance: 75 } : path === ownPath ? emptyMembership : emptyHistory);
    }).mockImplementationOnce(() => new Promise(resolve => { resolveSession = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveBalance = resolve; }));
    vi.stubGlobal("fetch", fetch); page(); await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(screen.queryByText(/999 créditos/u)).not.toBeInTheDocument();
    await act(async () => { resolveSession(Response.json(authenticated)); });
    expect(await screen.findByText("Cargando tu saldo…")).toBeVisible();
    await act(async () => { resolveBalance(Response.json({ balance: 75 })); });
    expect(await screen.findByText("Saldo disponible: 75 créditos")).toBeVisible();
    expect(client.getQueryData(balanceKey(user.id))).toEqual({ balance: 75 });
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/session", "/api/v1/credits/me", ownPath]);
    const link = screen.getByRole("link", { name: "Consultar historial de créditos" });
    expect(link).toHaveAttribute("href", "/cuenta/creditos"); await userEvent.setup().click(link);
    expect(await screen.findByText("Todavía no tienes movimientos de créditos.")).toBeVisible();
  });

  it("shows a simple error and retries the shared balance query explicitly, including a zero balance", async () => {
    let reads = 0;
    const fetch = vi.fn(async path => {
      if (path === "/api/v1/auth/session") return Response.json(authenticated);
      if (path === "/api/v1/credits/me") return reads++ === 0 ? problem(500) : Response.json({ balance: 0 });
      return Response.json(emptyMembership);
    }); vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar tu saldo.");
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument(); expect(fetch).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("link", { name: "Consultar historial de créditos" })).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar saldo" }));
    expect(await screen.findByText("Saldo disponible: 0 créditos")).toBeVisible();
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/session", "/api/v1/credits/me", ownPath, "/api/v1/credits/me"]);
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

describe("IF-13 personal membership summary", () => {
  it("hides cached membership until the current read succeeds and reuses the IF-15 query and link", async () => {
    let finish;
    client.setQueryData(membershipKey(user.id), { membership: active, pendingRequest: null });
    const fetch = http(() => new Promise(resolve => { finish = resolve; })); page();
    expect(await screen.findByText("Cargando tu membresía…")).toBeVisible();
    expect(screen.queryByText(/Membresía activa|No tienes una membresía confirmada/u)).not.toBeInTheDocument();
    const cached = client.getQueryCache().find({ queryKey: membershipKey(user.id), exact: true });
    await act(async () => { finish(Response.json(emptyMembership)); });
    expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
    expect(screen.getByText("Saldo disponible: 75 créditos")).toBeVisible();
    const link = screen.getByRole("link", { name: "Consultar membresía y gestionar solicitudes" });
    expect(link).toHaveAttribute("href", "/cuenta/membresia");
    const base = fetch.getMockImplementation();
    fetch.mockImplementation((path, options) => path === "/api/v1/membership-plans" ? Response.json({ items: [
      { code: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00" },
      { code: "quarterly", months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00" },
      { code: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00" },
      { code: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00" },
    ] }) : path === ownPath ? Response.json(emptyMembership) : base(path, options));
    await userEvent.setup().click(link);
    expect(await screen.findByText("No tienes ninguna solicitud pendiente.")).toBeVisible();
    expect(client.getQueryCache().find({ queryKey: membershipKey(user.id), exact: true })).toBe(cached);
    expect(fetch.mock.calls.filter(([path]) => path === ownPath)).toHaveLength(2);
    expect(fetch.mock.calls.find(([path]) => path === ownPath)[1]).toMatchObject({ credentials: "same-origin", cache: "no-store" });
  });

  it("shows the current modality and confirmed expiry including an already confirmed future renewal", async () => {
    http(() => Response.json({ membership: active, pendingRequest: null })); page();
    expect(await screen.findByText("Membresía activa · Modalidad mensual")).toBeVisible();
    expect(membershipSection().getByText("1 de noviembre de 2031")).toHaveAttribute("datetime", future.endDate);
    expect(membershipSection().queryByText(/Solicitud pendiente|expirada/u)).not.toBeInTheDocument();
  });

  it("shows expired membership independently of a pending renewal", async () => {
    http(() => Response.json({ membership: { ...active, active: false, currentPeriod: null, latestPeriod: period }, pendingRequest: pending })); page();
    expect(await screen.findByText("Membresía expirada.")).toBeVisible();
    expect(membershipSection().getByText(/Solicitud pendiente · Modalidad semestral/u)).toHaveTextContent("Pendiente de confirmación administrativa.");
    expect(membershipSection().queryByText(/Membresía activa|Vencimiento/u)).not.toBeInTheDocument();
  });

  it.each([false, true])("keeps a pending first request distinct from confirmed membership, requiresAcceptance=%s", async requiresAcceptance => {
    http(() => Response.json({ membership: null, pendingRequest: { ...pending, requiresAcceptance } })); page();
    expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
    expect(membershipSection().getByText(/Solicitud pendiente · Modalidad semestral/u)).toBeVisible();
    expect(Boolean(membershipSection().queryByText("La solicitud necesita una nueva aceptación de condiciones."))).toBe(requiresAcceptance);
    expect(membershipSection().queryByText(/Membresía activa/u)).not.toBeInTheDocument();
  });

  it("does not claim a status after a failed read and retries only membership while preserving credits", async () => {
    let reads = 0;
    const fetch = http(() => reads++ === 0 ? problem(500) : Response.json(emptyMembership)); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar tu membresía.");
    expect(screen.getByText("Saldo disponible: 75 créditos")).toBeVisible();
    expect(membershipSection().queryByText(/No tienes|Membresía activa|expirada/u)).not.toBeInTheDocument();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar membresía" }));
    expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
    expect(fetch.mock.calls.filter(([path]) => path === ownPath)).toHaveLength(2);
    expect(fetch.mock.calls.filter(([path]) => path === "/api/v1/credits/me")).toHaveLength(1);
  });

  it("clears both private summaries if membership confirms that the session has expired", async () => {
    http(() => problem(401)); page();
    expect(await screen.findByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(client.getQueryData(membershipKey(user.id))).toBeUndefined();
    expect(client.getQueryData(balanceKey(user.id))).toBeUndefined();
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/cuenta");
  });

  it.each(["logout", "change"])("does not restore the previous user's late membership data after session %s", async transition => {
    let finish, signal;
    const fetch = http((path, options) => new Promise(resolve => { signal = options.signal; finish = resolve; })); page();
    await screen.findByText("Cargando tu membresía…");
    const next = transition === "logout" ? anonymousSession : { authenticated: true, user: { ...user, id: "26", name: "Otra persona" } };
    const base = fetch.getMockImplementation();
    fetch.mockImplementation((path, options) => path === "/api/v1/auth/session" ? Response.json(next) : path === ownPath ? Response.json(emptyMembership) : base(path, options));
    await act(async () => { await replaceSession(client, next); });
    expect(signal.aborted).toBe(true);
    await act(async () => { finish(Response.json({ membership: active, pendingRequest: pending })); });
    await waitFor(() => expect(client.getQueryData(membershipKey(user.id))).toBeUndefined());
    expect(screen.queryByText(/Membresía activa|Solicitud pendiente/u)).not.toBeInTheDocument();
    if (transition === "logout") await screen.findByRole("form", { name: "Inicio de sesión" });
    else {
      await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
      expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
      expect(client.getQueryData(membershipKey("26"))).toEqual(emptyMembership);
    }
  });
});
