import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { membershipKey, quoteKey } from "../membership.js";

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

const token = "x".repeat(43), requestsPath = "/api/v1/membership-requests";
const writes = fetch => fetch.mock.calls.filter(([, options]) => ["POST", "PATCH"].includes(options.method));
function requestsHttp(initialPending = null, send) {
  const server = { pending: initialPending, session: authenticated, failReads: false, quoteUpdates: {} };
  const fetch = vi.fn(async (path, options) => {
    if (path === "/api/v1/auth/session") return Response.json(server.session);
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (options.method) {
      const body = JSON.parse(options.body), version = server.pending ? server.pending.conditionsVersion + 1 : 1;
      const updated = { ...pending, id: server.pending?.id ?? "41", requestedAt: server.pending?.requestedAt ?? "2030-10-15T10:00:00.000Z",
        plan: body.plan, conditions: body.acceptedConditions, conditionsVersion: version, acceptedVersion: version,
        acceptedAt: "2030-10-15T10:00:00.000Z", conditionsUpdatedAt: options.method === "PATCH" ? "2030-10-15T10:00:00.000Z" : null,
        requiresAcceptance: false };
      if (send) return send({ path, options, body, updated, server });
      server.pending = updated;
      return Response.json(updated, { status: options.method === "POST" ? 201 : 200 });
    }
    if (server.failReads && (path === ownPath || path.startsWith(ownPath + "/quote"))) return problem(503);
    if (path === ownPath) return Response.json({ membership: null, pendingRequest: server.pending });
    const override = server.quoteUpdates[new URLSearchParams(path.split("?")[1]).get("plan")];
    return override ? Response.json(override) : response(path);
  });
  vi.stubGlobal("fetch", fetch); return { fetch, server };
}
async function openRequest() {
  if (screen.queryByRole("dialog")) return;
  const button = await screen.findByRole("button", { name: /^(Solicitar membresía|Ampliar|Renovar membresía|Modificar)$/u });
  await userEvent.setup().click(button);
}
async function selectPlan(plan = "monthly") {
  await openRequest();
  const labels = { monthly: /^1 mes /u, quarterly: /^3 meses /u, semiannual: /^6 meses /u, annual: /^12 meses /u };
  await userEvent.setup().click(await screen.findByRole("radio", { name: labels[plan] }));
  await screen.findByRole("checkbox", { name: "Acepto las condiciones económicas y temporales mostradas." });
}
const accept = () => userEvent.setup().click(screen.getByRole("checkbox", { name: "Acepto las condiciones económicas y temporales mostradas." }));

describe("IF-15 membership with controlled HTTP", () => {
  it("opens from account navigation and shows server-priced options only in the modal", async () => {
    const fetch = http(); window.history.replaceState(null, "", "/cuenta"); page();
    await userEvent.setup().click(within(await screen.findByRole("navigation", { name: "Navegación de Mi cuenta" })).getByRole("link", { name: "Membresía", exact: true }));
    expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
    expect(screen.queryByText("No tienes ninguna solicitud pendiente.")).not.toBeInTheDocument();
    expect(fetch.mock.calls.filter(([url]) => url.startsWith(ownPath + "/quote"))).toHaveLength(0);
    await openRequest();
    const options = await screen.findAllByRole("radio");
    expect(options.map(option => option.value)).toEqual(["monthly", "quarterly", "semiannual", "annual"]);
    for (const price of ["10,00", "27,00", "48,00", "84,00"]) expect(screen.getByText(new RegExp(price, "u"))).toBeVisible();
  });

  it.each([true, false])("displays the last included day of confirmed coverage, active=%s", async isActive => {
    http(path => path === ownPath ? Response.json({ membership: isActive ? active : { ...active, active: false, currentPeriod: null, latestPeriod: current }, pendingRequest: null }) : response(path));
    page();
    expect(await screen.findByText(isActive ? "Activa" : "Expirada")).toBeVisible();
    expect(screen.getByText(isActive ? "31/01/2031" : "31/10/2030")).toBeVisible();
    expect(screen.getByRole("button", { name: isActive ? "Ampliar" : "Renovar membresía" })).toBeVisible();
    if (isActive) expect(screen.getByText(/Modalidad actual mensual/u)).toBeVisible();
  });

  it.each([["2027-12-01", "30/11/2027"], ["2027-01-01", "31/12/2026"], ["2028-03-01", "29/02/2028"]])("shows the civil day before exclusive end %s", async (endDate, displayed) => {
    http(path => path === ownPath ? Response.json({ membership: { ...active, latestPeriod: { ...future, endDate } }, pendingRequest: null }) : response(path));
    page();
    expect(await screen.findByText(displayed)).toBeVisible();
  });

  it("distinguishes the current confirmed expiry from the server's estimated expiry", async () => {
    http(path => path === ownPath ? Response.json({ membership: active, pendingRequest: null }) : response(path));
    page(); await selectPlan();
    const terms = within(screen.getByRole("region", { name: "Condiciones estimadas" }));
    expect(terms.getByText("Fecha actual de vencimiento").nextElementSibling).toHaveTextContent("31/01/2031");
    expect(terms.getByText("Vencimiento estimado").nextElementSibling).toHaveTextContent("31/10/2030");
  });

  it.each([false, true])("shows the pending request and its acceptance requirement=%s", async requiresAcceptance => {
    const request = requiresAcceptance ? { ...pending, acceptedVersion: null, acceptedAt: null, requiresAcceptance,
      conditions: { ...pending.conditions, referenceDate: null, endDate: null, estimatedAmountEur: null } } : pending;
    http(path => path === ownPath ? Response.json({ ...empty, pendingRequest: request }) : response(path)); page();
    expect(await screen.findByText("Pendiente de confirmación")).toBeVisible();
    expect(screen.getByText("Duración solicitada: 6 meses")).toBeVisible();
    expect(screen.getByRole("button", { name: "Modificar" })).toBeVisible();
    if (requiresAcceptance) expect(screen.getByText(/necesita una nueva aceptación/u)).toBeVisible();
    else expect(screen.getByText(/Importe estimado: 44,39/u)).toBeVisible();
  });

  it("offers only modification for a pending request and does not request acceptance without changes", async () => {
    const request = { ...pending, plan: "monthly", conditions: { ...quotes.monthly } };
    delete request.conditions.plan;
    const { fetch } = requestsHttp(request); page();
    expect(await screen.findByRole("button", { name: "Modificar" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Solicitar membresía" })).not.toBeInTheDocument();
    await openRequest();
    expect(await screen.findByText("La solicitud no tiene cambios pendientes de aceptación.")).toBeVisible();
    expect(screen.queryByRole("checkbox", { name: /Acepto/u })).not.toBeInTheDocument();
    expect(writes(fetch)).toHaveLength(0);
    await selectPlan("annual");
    expect(screen.getByRole("checkbox", { name: /Acepto/u })).not.toBeChecked();
  });

  it("hides the extension action while an active membership has a pending request", async () => {
    http(path => path === ownPath ? Response.json({ membership: active, pendingRequest: pending }) : response(path));
    page();
    expect(await screen.findByRole("button", { name: "Modificar" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ampliar" })).not.toBeInTheDocument();
    expect(screen.getByText("31/01/2031")).toBeVisible();
  });

  it("shows server conditions for the selected plan and cancels a superseded estimate", async () => {
    let resolveMonthly, monthlySignal;
    const fetch = http((path, options) => path === quotePath("monthly") ? new Promise(resolve => {
      resolveMonthly = resolve; monthlySignal = options.signal;
    }) : response(path)); page();
    await openRequest();
    await userEvent.setup().click(await screen.findByRole("radio", { name: /^1 mes /u }));
    expect(await screen.findByText("Calculando las condiciones…")).toBeVisible();
    await userEvent.setup().click(screen.getByRole("radio", { name: /^12 meses /u }));
    const conditions = within(screen.getByRole("region", { name: "Condiciones estimadas" }));
    expect(await conditions.findByText(/80,84/u)).toBeVisible(); expect(screen.getByRole("radio", { name: /^12 meses /u })).toBeChecked();
    expect(conditions.getByText(/84,00/u)).toBeVisible(); expect(conditions.getByText(/7,00/u)).toBeVisible();
    expect(document.querySelector('time[datetime="2031-09-30"]')).toBeVisible();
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
    if (target === plansPath || target.startsWith(ownPath + "/quote")) { await openRequest(); if (target !== plansPath) await userEvent.setup().click(await screen.findByRole("radio", { name: /^1 mes /u })); }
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
    if (target === plansPath || target.startsWith(ownPath + "/quote")) { await openRequest(); if (target !== plansPath) await userEvent.setup().click(await screen.findByRole("radio", { name: /^1 mes /u })); }
    expect(await screen.findByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/cuenta/membresia");
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
    expect(client.getQueryData(membershipKey(user.id))).toBeUndefined(); expect(client.getQueryData(quoteKey(user.id, "monthly"))).toBeUndefined();
  });

  it.each(["logout", "change"])("ignores late membership and quote responses after session %s", async transition => {
    const other = { authenticated: true, user: { ...user, id: "26", name: "Otro titular" } };
    let session = authenticated, membershipReads = 0;
    const pendingReads = [];
    vi.stubGlobal("fetch", vi.fn(async (path, options) => {
      if (path === "/api/v1/auth/session") return Response.json(session);
      if (path === plansPath) return Response.json(plans);
      if (path === ownPath && ++membershipReads === 1) return Response.json(empty);
      if (session === authenticated) return new Promise(resolve => { pendingReads.push({ path, signal: options.signal, resolve }); });
      return response(path);
    })); page();
    await openRequest();
    await userEvent.setup().click(await screen.findByRole("radio", { name: /^1 mes /u }));
    void client.invalidateQueries({ queryKey: membershipKey(user.id), exact: true });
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
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(client.getQueryData(membershipKey(other.user.id))).toEqual(empty);
    }
  });

  it("requires express acceptance, posts only the displayed conditions with CSRF and prevents duplicate sends", async () => {
    let finish;
    const { fetch } = requestsHttp(null, ({ updated, server }) => new Promise(resolve => {
      finish = () => { server.pending = updated; resolve(Response.json(updated, { status: 201 })); };
    })); page(); await selectPlan();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" })).toBeDisabled();
    expect(writes(fetch)).toHaveLength(0); await accept();
    const form = screen.getByRole("form", { name: "Solicitud de membresía" });
    fireEvent.submit(form); fireEvent.submit(form);
    await waitFor(() => expect(writes(fetch)).toHaveLength(1));
    expect(screen.getByText("Guardando la solicitud…")).toBeVisible();
    expect(screen.getByRole("group", { name: "Selecciona una duración" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.getByRole("dialog")).toBeVisible();
    const [url, options] = writes(fetch)[0], { plan, ...acceptedConditions } = quotes.monthly;
    expect(url).toBe(requestsPath);
    expect(options).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "X-CSRF-Token": token, "Content-Type": "application/json" } });
    expect(JSON.parse(options.body)).toEqual({ plan, acceptedConditions });
    await act(async () => { finish(); });
    expect(await screen.findByText("Solicitud registrada. Permanece pendiente de confirmación administrativa.")).toBeVisible();
    expect(await screen.findByText(/Importe estimado: 5,48/u)).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("No tienes una membresía confirmada.")).toBeVisible();
    expect(client.getQueryData(membershipKey(user.id)).pendingRequest.id).toBe("41");
    expect(writes(fetch)).toHaveLength(1);
  });

  it("patches the existing request with its current version and displays the server's updated request", async () => {
    const { fetch } = requestsHttp(pending); page(); await openRequest();
    expect(await screen.findByRole("radio", { name: /^6 meses /u })).toBeChecked();
    await selectPlan("annual"); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByText("Solicitud actualizada. Permanece pendiente de confirmación administrativa.");
    expect(await screen.findByText("Duración solicitada: 12 meses")).toBeVisible();
    const [url, options] = writes(fetch)[0], { plan, ...acceptedConditions } = quotes.annual;
    expect(url).toBe(requestsPath + "/" + pending.id); expect(options.method).toBe("PATCH");
    expect(JSON.parse(options.body)).toEqual({ plan, acceptedConditions, conditionsVersion: 1 });
    expect(client.getQueryData(membershipKey(user.id)).pendingRequest).toMatchObject({ id: pending.id,
      requestedAt: pending.requestedAt, conditionsVersion: 2, acceptedVersion: 2, requiresAcceptance: false });
  });

  it("accepts new conditions while keeping the same pending plan", async () => {
    const { plan, ...conditions } = quotes.monthly;
    const stale = { ...pending, plan, requiresAcceptance: true, conditions: { ...conditions, referenceDate: "2030-09-15", endDate: "2030-10-01", estimatedAmountEur: "5.33" } };
    const { fetch } = requestsHttp(stale); page(); await selectPlan(); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByText("Solicitud actualizada. Permanece pendiente de confirmación administrativa.");
    expect(JSON.parse(writes(fetch)[0][1].body)).toEqual({ plan, acceptedConditions: conditions, conditionsVersion: 1 });
    await waitFor(() => expect(screen.queryByText(/necesita una nueva aceptación/u)).not.toBeInTheDocument());
    expect(client.getQueryData(membershipKey(user.id)).pendingRequest).toMatchObject({ id: stale.id, plan: "monthly", conditionsVersion: 2, requiresAcceptance: false });
  });

  it("clears acceptance when selecting another estimate", async () => {
    const { fetch } = requestsHttp(); page(); await selectPlan(); await accept();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" })).toBeEnabled();
    await selectPlan("annual"); expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" })).toBeDisabled(); expect(writes(fetch)).toHaveLength(0);
  });

  it("recovers current state and terms after 409 and requires fresh acceptance of the new version", async () => {
    let calls = 0;
    const { fetch } = requestsHttp(pending, ({ updated, server }) => {
      if (calls++ === 0) {
        server.pending = { ...pending, conditionsVersion: 2, acceptedVersion: 2 };
        server.quoteUpdates.annual = { ...quotes.annual, referenceDate: "2030-10-16", endDate: "2031-11-01", estimatedAmountEur: "87.61" };
        return problem(409);
      }
      server.pending = updated; return Response.json(updated);
    }); page(); await selectPlan("annual"); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByText("Estado y condiciones comprobados. Revisa los datos y acepta expresamente antes de realizar otro envío.");
    expect(screen.getByText(/87,61/u)).toBeVisible(); expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" })).toBeDisabled(); expect(writes(fetch)).toHaveLength(1);
    expect(fetch.mock.calls.filter(([path]) => path === ownPath)).toHaveLength(2);
    expect(fetch.mock.calls.filter(([path]) => path === quotePath("annual"))).toHaveLength(2);
    await accept(); await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByText("Solicitud actualizada. Permanece pendiente de confirmación administrativa.");
    expect(JSON.parse(writes(fetch)[1][1].body)).toMatchObject({ conditionsVersion: 2, acceptedConditions: { estimatedAmountEur: "87.61", referenceDate: "2030-10-16" } });
  });

  it.each(["network", "500", "malformed"])("checks a possibly committed %s response without replaying POST", async fault => {
    const { fetch } = requestsHttp(null, ({ updated, server }) => {
      server.pending = updated;
      if (fault === "network") throw new TypeError("private-marker");
      return fault === "500" ? problem(500) : Response.json({ invalid: true }, { status: 201 });
    }); page(); await selectPlan(); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByText("Estado comprobado. La solicitud está registrada y no tiene cambios pendientes de aceptación.");
    expect(screen.getByText(/Importe estimado: 5,48/u)).toBeVisible();
    expect(screen.queryByRole("form", { name: "Solicitud de membresía" })).not.toBeInTheDocument();
    expect(writes(fetch)).toHaveLength(1);
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it("keeps sending locked when recovery fails until an explicit successful check and new acceptance", async () => {
    let attempts = 0;
    const { fetch, server } = requestsHttp(null, ({ updated, server }) => {
      if (attempts++ === 0) { server.failReads = true; throw new TypeError("offline"); }
      server.pending = updated; return Response.json(updated, { status: 201 });
    }); page(); await selectPlan(); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByRole("button", { name: "Comprobar solicitud" });
    expect(screen.queryByRole("form", { name: "Solicitud de membresía" })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Selecciona una duración" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
    expect(writes(fetch)).toHaveLength(1);
    server.failReads = false;
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar solicitud" }));
    await screen.findByText("Estado y condiciones comprobados. Revisa los datos y acepta expresamente antes de realizar otro envío.");
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" })).toBeDisabled();
    await accept(); await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await screen.findByText("Solicitud registrada. Permanece pendiente de confirmación administrativa."); expect(writes(fetch)).toHaveLength(2);
  });

  it.each([403, 422])("handles a definite %s rejection safely and clears acceptance", async status => {
    const { fetch } = requestsHttp(null, () => problem(status)); page(); await selectPlan(); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(status === 403 ? "seguridad del envío" : "servidor ha rechazado los datos");
    expect(screen.getByRole("checkbox")).not.toBeChecked(); expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" })).toBeDisabled();
    expect(writes(fetch)).toHaveLength(1); expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it("does not send a mutation when obtaining CSRF fails", async () => {
    const { fetch } = requestsHttp(); page(); await selectPlan(); await accept();
    fetch.mockRejectedValueOnce(new TypeError("offline"));
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("preparar el envío"); expect(writes(fetch)).toHaveLength(0);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("clears private data and returns to login when submitting confirms an expired session", async () => {
    const { server } = requestsHttp(null, ({ server }) => { server.session = anonymousSession; return problem(401); });
    page(); await selectPlan(); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    expect(await screen.findByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(client.getQueryData(membershipKey(user.id))).toBeUndefined(); expect(client.getQueryData(quoteKey(user.id, "monthly"))).toBeUndefined();
    expect(client.getQueryData(sessionKey)).toEqual(server.session);
  });

  it.each(["logout", "change"])("ignores a late mutation result after session %s", async transition => {
    let finish, signal;
    const { fetch, server } = requestsHttp(null, ({ updated, options }) => new Promise(resolve => {
      signal = options.signal; finish = () => resolve(Response.json(updated, { status: 201 }));
    })); page(); await selectPlan(); await accept();
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await waitFor(() => expect(finish).toBeTypeOf("function"));
    server.session = transition === "logout" ? anonymousSession : { authenticated: true, user: { ...user, id: "26", name: "Otro titular" } };
    await act(async () => { await replaceSession(client, server.session); });
    await waitFor(() => expect(signal.aborted).toBe(true)); await act(async () => { finish(); });
    await waitFor(() => expect(client.getQueryData(membershipKey(user.id))).toBeUndefined());
    expect(screen.queryByText(/Solicitud registrada\./u)).not.toBeInTheDocument(); expect(writes(fetch)).toHaveLength(1);
    if (transition === "logout") await screen.findByRole("form", { name: "Inicio de sesión" });
    else {
      await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
      expect(await screen.findByText("No tienes una membresía confirmada.")).toBeVisible();
      expect(client.getQueryData(membershipKey("26"))).toEqual(empty);
    }
  });

  it("does not submit after session loss while CSRF is still pending", async () => {
    let finish;
    const { fetch, server } = requestsHttp(); page(); await selectPlan(); await accept();
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve(Response.json({ csrfToken: token })); }));
    await userEvent.setup().click(within(screen.getByRole("dialog")).getByRole("button", { name: "Solicitar membresía" }));
    await waitFor(() => expect(finish).toBeTypeOf("function")); server.session = anonymousSession;
    await act(async () => { await replaceSession(client, anonymousSession); });
    await act(async () => { finish(); }); expect(writes(fetch)).toHaveLength(0);
    await screen.findByRole("form", { name: "Inicio de sesión" });
  });
});
