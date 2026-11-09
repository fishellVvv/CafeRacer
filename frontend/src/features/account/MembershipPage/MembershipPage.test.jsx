import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { membershipKey, quoteKey } from "./membership.js";

const user = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user }, empty = { membership: null, pendingRequest: null };
const plans = { items: [
  { code: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00" },
  { code: "quarterly", months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00" },
  { code: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00" },
  { code: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00" },
] };
const quotes = {
  monthly: { plan: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00", referenceDate: "2030-10-15", endDate: "2030-11-01", estimatedAmountEur: "5.48" },
  annual: { plan: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00", referenceDate: "2030-10-15", endDate: "2031-10-01", estimatedAmountEur: "80.84" },
};
const current = { id: "9007199254740993", plan: "monthly", startDate: "2030-10-05", endDate: "2030-11-01" };
const future = { id: "9223372036854775807", plan: "quarterly", startDate: "2030-11-01", endDate: "2031-02-01" };
const active = { id: "12", active: true, currentPeriod: current, latestPeriod: future };
const pending = { id: "9007199254740995", plan: "semiannual", status: "pending", requestedAt: "2030-10-15T08:00:00.000Z",
  conditionsVersion: 1, acceptedVersion: 1, conditionsUpdatedAt: null, acceptedAt: "2030-10-15T08:00:00.000Z",
  conditions: { months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00", referenceDate: "2030-10-15", endDate: "2031-04-01", estimatedAmountEur: "44.39" }, requiresAcceptance: false };
const ownPath = "/api/v1/memberships/me", plansPath = "/api/v1/membership-plans";
const quotePath = plan => ownPath + "/quote?plan=" + plan;
const problem = status => Response.json({ status, detail: "SELECT private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/cuenta/membresia"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
function response(path) {
  if (path === ownPath) return Response.json(empty);
  if (path === plansPath) return Response.json(plans);
  if (path === "/api/v1/credits/me") return Response.json({ balance: 0 });
  if (path.startsWith(ownPath + "/quote?")) return Response.json(quotes[new URLSearchParams(path.split("?")[1]).get("plan")]);
  throw new Error("Unexpected request");
}
function http(handler = response) {
  const fetch = vi.fn(async (path, options) => path === "/api/v1/auth/session" ? Response.json(authenticated) : handler(path, options));
  vi.stubGlobal("fetch", fetch); return fetch;
}

describe("IF-15 read-only membership with controlled HTTP", () => {
  it("opens from account navigation, waits for verified access and queries no conditions until selection", async () => {
    const fetch = http(); window.history.replaceState(null, "", "/cuenta"); page();
    await userEvent.setup().click(await screen.findByRole("link", { name: "Membresía", exact: true }));
    expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
    expect(screen.getByText("No tienes ninguna solicitud pendiente.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Membresía", exact: true })).toHaveAttribute("aria-current", "page");
    const options = within(await screen.findByLabelText("Selecciona una modalidad")).getAllByRole("option");
    expect(options.map(option => option.getAttribute("value"))).toEqual(["", "monthly", "quarterly", "semiannual", "annual"]);
    expect(options.slice(1).map(option => option.textContent)).toEqual([
      expect.stringContaining("10,00"), expect.stringContaining("27,00"), expect.stringContaining("48,00"), expect.stringContaining("84,00"),
    ]);
    expect(fetch.mock.calls.filter(([url]) => url.startsWith(ownPath + "/quote"))).toHaveLength(0);
    expect(fetch.mock.calls.every(([, options]) => !options.method || options.method === "GET")).toBe(true);
    expect(screen.queryByRole("button", { name: /solicitar|aceptar|activar|pagar/u })).not.toBeInTheDocument();
  });

  it.each([true, false])("displays confirmed membership dates, active=%s and a distinct future renewal", async isActive => {
    http(path => path === ownPath ? Response.json({ membership: isActive ? active : { ...active, active: false, currentPeriod: null, latestPeriod: current }, pendingRequest: null }) : response(path));
    page(); expect(await screen.findByRole("heading", { name: isActive ? "Membresía activa" : "Membresía expirada" })).toBeVisible();
    const section = within(screen.getByRole("region", { name: "Tu membresía" }));
    expect(section.getByText("Modalidad mensual")).toBeVisible();
    expect(document.querySelector(`time[datetime="${current.startDate}"]`)).toHaveTextContent("5 de octubre de 2030");
    if (isActive) {
      expect(section.getByRole("heading", { name: "Renovación confirmada" })).toBeVisible();
      expect(section.getByText("Modalidad trimestral")).toBeVisible();
      expect(document.querySelector(`time[datetime="${future.endDate}"]`)).toHaveTextContent("1 de febrero de 2031");
    } else expect(section.getByText("Último periodo confirmado")).toBeVisible();
  });

  it.each([false, true])("shows the pending request and its acceptance requirement=%s without offering submission", async requiresAcceptance => {
    const request = requiresAcceptance ? { ...pending, acceptedVersion: null, acceptedAt: null, requiresAcceptance,
      conditions: { ...pending.conditions, referenceDate: null, endDate: null, estimatedAmountEur: null } } : pending;
    http(path => path === ownPath ? Response.json({ ...empty, pendingRequest: request }) : response(path)); page();
    expect(await screen.findByText("Modalidad semestral")).toBeVisible();
    expect(screen.getByText(requiresAcceptance ? "Esta solicitud necesita una nueva aceptación de condiciones antes de poder confirmarse." : "Pendiente de confirmación administrativa.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /solicitar|aceptar/u })).not.toBeInTheDocument();
    if (requiresAcceptance) expect(screen.queryByText(/Importe de la solicitud:/u)).not.toBeInTheDocument();
    else expect(screen.getByText(/Importe de la solicitud: 44,39/u)).toBeVisible();
  });

  it("shows server conditions for the selected plan and cancels a superseded estimate", async () => {
    let resolveMonthly, monthlySignal;
    const fetch = http((path, options) => path === quotePath("monthly") ? new Promise(resolve => {
      resolveMonthly = resolve; monthlySignal = options.signal;
    }) : response(path)); page();
    const select = await screen.findByLabelText("Selecciona una modalidad");
    await userEvent.setup().selectOptions(select, "monthly");
    expect(await screen.findByText("Calculando las condiciones…")).toBeVisible();
    await userEvent.setup().selectOptions(select, "annual");
    const conditions = within(screen.getByRole("region", { name: "Condiciones informativas" }));
    expect(await conditions.findByText(/80,84/u)).toBeVisible(); expect(conditions.getByText("12 meses")).toBeVisible();
    expect(conditions.getByText(/84,00/u)).toBeVisible(); expect(conditions.getByText(/7,00/u)).toBeVisible();
    expect(document.querySelector('time[datetime="2031-10-01"]')).toBeVisible();
    expect(monthlySignal.aborted).toBe(true);
    await act(async () => { resolveMonthly(Response.json(quotes.monthly)); });
    expect(conditions.queryByText(/5,48/u)).not.toBeInTheDocument();
    expect(fetch.mock.calls.filter(([url]) => url.startsWith(ownPath + "/quote")).map(([url]) => url)).toEqual([quotePath("monthly"), quotePath("annual")]);
    expect(fetch.mock.calls.every(([, options]) => options.cache === "no-store" && options.credentials === "same-origin" && !options.method)).toBe(true);
  });

  it.each([
    [ownPath, "Reintentar membresía"], [plansPath, "Reintentar modalidades"], [quotePath("monthly"), "Reintentar condiciones"],
  ])("shows a safe error and explicitly retries %s", async (target, label) => {
    let failed = false;
    const fetch = http(path => {
      if (path === target && !failed) { failed = true; return problem(503); }
      return response(path);
    }); page();
    if (target.startsWith(ownPath + "/quote")) await userEvent.setup().selectOptions(await screen.findByLabelText("Selecciona una modalidad"), "monthly");
    await screen.findByRole("button", { name: label });
    expect(fetch.mock.calls.filter(([path]) => path === target)).toHaveLength(1);
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: label }));
    await waitFor(() => expect(screen.queryByRole("button", { name: label })).not.toBeInTheDocument());
    expect(fetch.mock.calls.filter(([path]) => path === target)).toHaveLength(2);
  });

  it.each([ownPath, quotePath("monthly")])("clears private data after an authoritative 401 from %s", async target => {
    let expired = false;
    vi.stubGlobal("fetch", vi.fn(async path => {
      if (path === "/api/v1/auth/session") return Response.json(expired ? anonymousSession : authenticated);
      if (path === target) { expired = true; return problem(401); }
      return response(path);
    })); page();
    if (target.startsWith(ownPath + "/quote")) await userEvent.setup().selectOptions(await screen.findByLabelText("Selecciona una modalidad"), "monthly");
    expect(await screen.findByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/cuenta/membresia");
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
    expect(client.getQueryData(membershipKey(user.id))).toBeUndefined(); expect(client.getQueryData(quoteKey(user.id, "monthly"))).toBeUndefined();
  });

  it.each(["logout", "change"])("ignores late membership and quote responses after session %s", async transition => {
    const other = { authenticated: true, user: { ...user, id: "26", name: "Otro titular" } };
    let session = authenticated;
    const pendingReads = [];
    vi.stubGlobal("fetch", vi.fn(async (path, options) => {
      if (path === "/api/v1/auth/session") return Response.json(session);
      if (path === plansPath) return Response.json(plans);
      if (session === authenticated) return new Promise(resolve => { pendingReads.push({ path, signal: options.signal, resolve }); });
      return response(path);
    })); page();
    await userEvent.setup().selectOptions(await screen.findByLabelText("Selecciona una modalidad"), "monthly");
    await waitFor(() => expect(pendingReads).toHaveLength(2));
    expect(screen.getByText("Cargando tu membresía…")).toBeVisible();
    session = transition === "logout" ? anonymousSession : other;
    await act(async () => { await replaceSession(client, session); });
    expect(pendingReads.every(read => read.signal.aborted)).toBe(true);
    await act(async () => { for (const read of pendingReads) read.resolve(Response.json(read.path === ownPath
      ? { membership: active, pendingRequest: pending } : { ...quotes.monthly, estimatedAmountEur: "9999.99" })); });
    await waitFor(() => {
      expect(client.getQueryData(membershipKey(user.id))).toBeUndefined(); expect(client.getQueryData(quoteKey(user.id, "monthly"))).toBeUndefined();
    });
    expect(screen.queryByText(/9999,99/u)).not.toBeInTheDocument(); expect(screen.queryByText("Membresía activa")).not.toBeInTheDocument();
    if (transition === "logout") await screen.findByRole("form", { name: "Inicio de sesión" });
    else {
      await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
      expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
      expect(await screen.findByLabelText("Selecciona una modalidad")).toHaveValue("");
      expect(client.getQueryData(membershipKey(other.user.id))).toEqual(empty);
    }
  });
});
