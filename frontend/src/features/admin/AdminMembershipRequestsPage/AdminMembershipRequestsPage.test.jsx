import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { listKey, membershipRequestsKey } from "./requests.js";
import { membershipKey } from "../../account/membership.js";
import { balanceKey, movementsKey } from "../../credits.js";

const actor = { id: "25", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const authenticated = { authenticated: true, user: actor };
const current = { id: "9007199254740993", plan: "quarterly", startDate: "2030-08-01", endDate: "2030-11-01" };
const future = { id: "9223372036854775807", plan: "annual", startDate: "2030-11-01", endDate: "2031-11-01" };
const active = { id: "12", active: true, currentPeriod: current, latestPeriod: future };
const pending = { id: "9007199254740995", plan: "semiannual", status: "pending", requestedAt: "2030-10-15T08:00:00.000Z",
  conditionsVersion: 2, acceptedVersion: 2, conditionsUpdatedAt: "2030-10-15T08:00:00.000Z", acceptedAt: "2030-10-15T08:00:00.000Z",
  conditions: { months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00", referenceDate: "2030-10-15", endDate: "2031-04-01", estimatedAmountEur: "44.39" }, requiresAcceptance: false,
  applicant: { id: "9223372036854775807", name: "Zoe", lastName: "Ríos", email: "zoe@example.test" }, membership: null };
const second = { ...pending, id: "9007199254740996", applicant: { ...pending.applicant, id: "26", name: "Eva", email: "eva@example.test" }, membership: active };
const result = (items, page = 1, hasNextPage = false) => ({ items, pagination: { page, pageSize: 20, hasNextPage } });
const listPath = page => `/api/v1/admin/membership-requests?page=${page}&pageSize=20`;
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/admin/membresias"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
const review = () => within(screen.getByRole("dialog", { name: "Zoe Ríos" }));
const requestButton = name => screen.findByRole("button", { name: `Revisar solicitud de ${name} Ríos` });
async function select(name) {
  await userEvent.setup().click(await requestButton(name));
  await screen.findByRole("dialog", { name: `${name} Ríos` });
}
function http(read = () => Response.json(result([pending, second]))) {
  const server = { session: authenticated };
  const fetch = vi.fn(async (path, options) => {
    if (path === "/api/v1/auth/session") return Response.json(server.session);
    if (path.startsWith("/api/v1/admin/membership-requests?")) return read(path, options, server);
    if (path.startsWith("/api/v1/admin/users?")) return Response.json(result([]));
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", fetch); return { fetch, server };
}

const csrf = "x".repeat(43);
const confirmed = { requestId: pending.id, membershipId: "9007199254740997", periodId: "9007199254740998", plan: "semiannual",
  startDate: "2030-10-16", endDate: "2031-04-01", confirmedAmountEur: "44.13", creditsAssigned: 619 };
const writes = fetch => fetch.mock.calls.filter(([, options]) => options?.method === "POST");
function confirmationHttp(item = pending, submit) {
  const setup = http((path, options, server) => server.failReads ? problem(503) : Response.json(result(server.items)));
  const { fetch, server } = setup;
  Object.assign(server, { items: [item], failReads: false, confirmed });
  const base = fetch.getMockImplementation();
  fetch.mockImplementation(async (path, options) => {
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: csrf });
    if (path.endsWith("/confirm") && options.method === "POST") {
      if (submit) return submit({ server, options });
      server.items = []; return Response.json(server.confirmed);
    }
    return base(path, options);
  });
  return setup;
}
async function beginConfirmation(name = "Zoe") {
  page(); await select(name);
  await userEvent.setup().click(screen.getByRole("button", { name: "Revisar confirmación" }));
}
const sendConfirmation = () => userEvent.setup().click(screen.getByRole("button", { name: "Confirmar membresía" }));

describe("IF-28 review with controlled HTTP", () => {
  it("waits for a fresh administrator decision and a fresh private read before exposing cached data", async () => {
    let finishSession, finishRead;
    client.setQueryData(sessionKey, authenticated); client.setQueryData(listKey(actor.id, 1), result([pending]));
    const { fetch } = http(() => new Promise(resolve => { finishRead = resolve; }));
    fetch.mockImplementationOnce(() => new Promise(resolve => { finishSession = resolve; })); page();
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(document.body).not.toHaveTextContent(pending.applicant.email);
    expect(screen.queryByRole("navigation", { name: "Navegación de administración general" })).not.toBeInTheDocument();
    await act(async () => { finishSession(Response.json(authenticated)); });
    await screen.findByText("Cargando solicitudes…"); expect(document.body).not.toHaveTextContent(pending.applicant.email);
    await act(async () => { finishRead(Response.json(result([pending]))); });
    expect(await requestButton("Zoe")).toHaveTextContent(pending.applicant.email);
    expect(screen.getByRole("heading", { name: "Membresías", level: 1 })).toHaveFocus();
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/session", listPath(1)]);
    expect(fetch.mock.calls[1][1]).toMatchObject({ credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
    expect(client.getQueryData(listKey(actor.id, 1))).toEqual(result([pending]));
  });

  it("navigates between administrative areas with the verified persistent layout and without mutations", async () => {
    const { fetch } = http(); page(); await requestButton("Zoe");
    const nav = () => within(screen.getByRole("navigation", { name: "Navegación de administración general" }));
    expect(nav().getByRole("link", { name: "Membresías" })).toHaveAttribute("aria-current", "page");
    await userEvent.setup().click(nav().getByRole("link", { name: "Usuarios" }));
    await screen.findByText("No hay usuarios en esta página.");
    await userEvent.setup().click(nav().getByRole("link", { name: "Membresías" }));
    await requestButton("Zoe");
    expect(window.location.pathname).toBe("/admin/membresias");
    expect(fetch.mock.calls.filter(([path]) => path === "/api/v1/auth/session")).toHaveLength(1);
    expect(fetch.mock.calls.every(([, options]) => !options.method || options.method === "GET")).toBe(true);
  });

  it("keeps server ordering, paginates and clears selection without requesting a separate detail", async () => {
    const { fetch } = http(path => Response.json(path === listPath(1) ? result([pending, second], 1, true) : result([second], 2)));
    page(); await requestButton("Zoe");
    expect(screen.getAllByRole("button", { name: /Revisar solicitud de/u }).map(button => button.getAttribute("aria-label")))
      .toEqual(["Revisar solicitud de Zoe Ríos", "Revisar solicitud de Eva Ríos"]);
    await select("Zoe"); expect(review().getByText(new RegExp(`Solicitud ${pending.id}`, "u"))).toBeVisible();
    await userEvent.setup().click(review().getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Siguiente" })); await screen.findByText("Página 2");
    expect(screen.queryByRole("dialog", { name: "Zoe Ríos" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Anterior" })); await screen.findByText("Página 1");
    expect(screen.queryByRole("dialog", { name: "Zoe Ríos" })).not.toBeInTheDocument();
    expect(fetch.mock.calls.every(([path]) => path === "/api/v1/auth/session" || path.startsWith("/api/v1/admin/membership-requests?"))).toBe(true);
  });

  it.each(["absent", "active", "expired"])("shows accepted conditions, identity and %s membership without confirmation controls", async state => {
    const membership = state === "absent" ? null : state === "active" ? active : { ...active, active: false, currentPeriod: null, latestPeriod: current };
    http(() => Response.json(result([{ ...pending, membership }]))); page(); await requestButton("Zoe"); await select("Zoe");
    expect(review().getByText(new RegExp(`Usuario ${pending.applicant.id}`, "u"))).toBeVisible(); expect(review().getByText(pending.applicant.email)).toBeVisible();
    expect(review().getByText("6 meses")).toBeVisible(); expect(review().getByText("48,00 €")).toBeVisible();
    expect(review().getByText("8,00 €")).toBeVisible(); expect(review().getByText("44,39 €")).toBeVisible();
    expect(review().getByText("01/04/2031")).toHaveAttribute("datetime", "2031-04-01");
    expect(review().getByText(state === "absent" ? "Sin membresía confirmada." : state === "active" ? /Membresía activa/u : /Membresía expirada/u)).toBeVisible();
    if (state === "active") expect(review().getByRole("heading", { name: "Renovación futura confirmada" })).toBeVisible();
    else expect(review().queryByRole("heading", { name: "Renovación futura confirmada" })).not.toBeInTheDocument();
    expect(review().queryByRole("button", { name: "Confirmar membresía" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Confirmar/u })).not.toBeInTheDocument();
  });

  it("distinguishes missing acceptance and nullable conditions from confirmed dates or zero amounts", async () => {
    const item = { ...pending, requiresAcceptance: true, acceptedVersion: null, acceptedAt: null, conditionsUpdatedAt: null,
      conditions: { ...pending.conditions, referenceDate: null, endDate: null, estimatedAmountEur: null } };
    http(() => Response.json(result([item]))); page(); await requestButton("Zoe"); await select("Zoe");
    expect(review().getByText(/nueva aceptación de condiciones por el usuario/u)).toBeVisible();
    expect(review().getByText("No aceptada")).toBeVisible(); expect(review().getByText("No informado")).toBeVisible();
    expect(review().queryByText("0,00 €")).not.toBeInTheDocument(); expect(review().queryByText("01/04/2031")).not.toBeInTheDocument();
  });

  it("shows an empty list without inventing a selected request", async () => {
    http(() => Response.json(result([]))); page();
    expect(await screen.findByText("No hay solicitudes pendientes en esta página.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Revisar solicitud de/u })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  it.each(["network", "malformed", 500])("handles %s errors safely and retries only on demand", async fault => {
    let calls = 0;
    const { fetch } = http(() => {
      if (calls++ === 0) {
        if (fault === "network") throw new TypeError("private-marker");
        return fault === "malformed" ? Response.json(result([{ ...pending, applicant: { ...pending.applicant, phone: "private-marker" } }])) : problem(fault);
      }
      return Response.json(result([pending]));
    }); page(); expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido consultar las solicitudes.");
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument(); expect(fetch).toHaveBeenCalledTimes(2);
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar solicitudes" }));
    expect(await requestButton("Zoe")).toHaveTextContent(pending.applicant.email); expect(fetch).toHaveBeenCalledTimes(3);
  });

  it.each([null, "establishment_manager"])("denies role %s before any private request", async administrativeRole => {
    const { fetch, server } = http(); server.session = { authenticated: true, user: { ...actor, administrativeRole } }; page();
    expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(fetch).toHaveBeenCalledOnce(); expect(document.body).not.toHaveTextContent(pending.applicant.email);
    expect(screen.queryByRole("navigation", { name: "Navegación de administración general" })).not.toBeInTheDocument();
  });

  it("redirects anonymous access with the exact safe return path", async () => {
    const { server } = http(); server.session = anonymousSession; page();
    await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/admin/membresias");
    expect(client.getQueryData(listKey(actor.id, 1))).toBeUndefined();
  });

  it("keeps cached information hidden after a session check fails and retries access explicitly", async () => {
    client.setQueryData(sessionKey, authenticated); client.setQueryData(listKey(actor.id, 1), result([pending]));
    const { fetch } = http(); fetch.mockRejectedValueOnce(new TypeError("private-marker")); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el acceso");
    expect(document.body).not.toHaveTextContent(pending.applicant.email); expect(fetch).toHaveBeenCalledOnce();
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión", exact: true }));
    expect(await requestButton("Zoe")).toHaveTextContent(pending.applicant.email);
  });

  it.each([401, 403])("clears private data after an authoritative %s from the list", async status => {
    const { server } = http(() => { if (status === 401) server.session = anonymousSession; return problem(status); }); page();
    if (status === 401) await screen.findByRole("form", { name: "Inicio de sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    await waitFor(() => expect(client.getQueryData(listKey(actor.id, 1))).toBeUndefined());
    expect(document.body).not.toHaveTextContent(pending.applicant.email);
  });

  it.each(["logout", "change"])("aborts late private responses and cannot restore data after session %s", async transition => {
    let finish, signal;
    const { fetch, server } = http((path, options) => new Promise(resolve => { signal = options.signal; finish = resolve; })); page();
    await screen.findByText("Cargando solicitudes…");
    server.session = transition === "logout" ? anonymousSession : { authenticated: true, user: { ...actor, id: "26", name: "Otra administradora" } };
    const base = fetch.getMockImplementation();
    fetch.mockImplementation((path, options) => path.startsWith("/api/v1/admin/membership-requests?") ? Response.json(result([])) : base(path, options));
    await act(async () => { await replaceSession(client, server.session); }); expect(signal.aborted).toBe(true);
    await act(async () => { finish(Response.json(result([pending]))); });
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: membershipRequestsKey(actor.id) })).toHaveLength(0));
    expect(document.body).not.toHaveTextContent(pending.applicant.email);
    if (transition === "logout") await screen.findByRole("form", { name: "Inicio de sesión" });
    else {
      await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
      expect(await screen.findByText("No hay solicitudes pendientes en esta página.")).toBeVisible();
      expect(client.getQueryData(listKey("26", 1))).toEqual(result([]));
    }
  });
});

describe("IF-28 express confirmation and recovery", () => {
  it.each(["close", "escape"])("requires an explicit review and permits %s without CSRF or a write", async closeMethod => {
    const { fetch } = confirmationHttp(); await beginConfirmation();
    const dialog = screen.getByRole("dialog", { name: "Confirmar solicitud de membresía" });
    const step = within(dialog);
    expect(step.getByText("Zoe Ríos")).toBeVisible();
    expect(step.getByText(/zoe@example.test/u)).toBeVisible();
    expect(step.getByText(/Versión 2/u)).toHaveTextContent(pending.id);
    for (const [label, value] of [
      ["Modalidad", "Semestral"], ["Duración", "6 meses"], ["Tarifa total", "48,00 €"],
      ["Equivalente mensual", "8,00 €"], ["Estimación aceptada", "44,39 €"],
      ["Fecha de referencia", "15/10/2030"], ["Fin previsto (no incluido)", "01/04/2031"],
    ]) {
      expect(step.getByText(label).nextElementSibling).toHaveTextContent(value);
    }
    expect(step.getByText(/El servidor determinará el inicio efectivo/u)).toBeVisible();
    expect(screen.getByRole("button", { name: "Confirmar membresía" })).toHaveFocus();
    expect(fetch.mock.calls.some(([path]) => path === "/api/v1/auth/csrf")).toBe(false); expect(writes(fetch)).toHaveLength(0);
    if (closeMethod === "close") await userEvent.setup().click(step.getByRole("button", { name: "Cerrar ventana" }));
    else fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(screen.queryByRole("button", { name: "Confirmar membresía" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Revisar confirmación" })).toHaveFocus(); expect(writes(fetch)).toHaveLength(0);
  });

  it("uses the singular duration for a one-month request", async () => {
    confirmationHttp({ ...pending, conditions: { ...pending.conditions, months: 1 } });
    await beginConfirmation();
    const step = within(screen.getByRole("dialog", { name: "Confirmar solicitud de membresía" }));
    expect(step.getByText("Duración").nextElementSibling).toHaveTextContent(/^1 mes$/u);
  });

  it("sends only the reviewed version and CSRF once, keeps the confirmed result after refresh and invalidates only related private data", async () => {
    let finish;
    const { fetch, server } = confirmationHttp(pending, () => new Promise(resolve => { finish = resolve; }));
    client.setQueryData(sessionKey, authenticated);
    for (const id of [pending.applicant.id, actor.id]) {
      client.setQueryData(membershipKey(id), { marker: id }); client.setQueryData(balanceKey(id), { balance: 200 });
      client.setQueryData(movementsKey(id, 1), { marker: id });
    }
    await beginConfirmation(); const button = screen.getByRole("button", { name: "Confirmar membresía" });
    fireEvent.click(button); fireEvent.click(button); await waitFor(() => expect(finish).toBeTypeOf("function"));
    expect(writes(fetch)).toHaveLength(1); expect(button).toBeDisabled();
    const dialog = screen.getByRole("dialog", { name: "Confirmar solicitud de membresía" });
    expect(within(dialog).getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
    fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Revisar solicitud de Zoe Ríos" })).toBeDisabled();
    expect(writes(fetch)[0][0]).toBe(`/api/v1/admin/membership-requests/${pending.id}/confirm`);
    expect(writes(fetch)[0][1]).toMatchObject({ credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf } });
    expect(JSON.parse(writes(fetch)[0][1].body)).toEqual({ conditionsVersion: 2 });
    await act(async () => { server.items = []; finish(Response.json(confirmed)); });
    await screen.findByText("No hay solicitudes pendientes en esta página.");
    const output = within(screen.getByRole("region", { name: "Membresía confirmada" }));
    expect(output.getByText(confirmed.requestId)).toBeVisible(); expect(output.getByText(confirmed.membershipId)).toBeVisible(); expect(output.getByText(confirmed.periodId)).toBeVisible();
    expect(output.getByText("Semestral")).toBeVisible(); expect(output.getByText("16/10/2030")).toHaveAttribute("datetime", confirmed.startDate);
    expect(output.getByText("01/04/2031")).toHaveAttribute("datetime", confirmed.endDate);
    expect(output.getByText("44,39 €")).toBeVisible(); expect(output.getByText("44,13 €")).toBeVisible(); expect(output.getByText("619")).toBeVisible();
    expect(output.getByRole("heading", { name: "Membresía confirmada" })).toHaveFocus();
    expect(fetch.mock.calls.filter(([path]) => path === listPath(1))).toHaveLength(2);
    for (const key of [membershipKey(pending.applicant.id), balanceKey(pending.applicant.id), movementsKey(pending.applicant.id, 1)]) expect(client.getQueryState(key).isInvalidated).toBe(true);
    for (const key of [membershipKey(actor.id), balanceKey(actor.id), movementsKey(actor.id, 1)]) expect(client.getQueryState(key).isInvalidated).toBe(false);
    expect(writes(fetch)).toHaveLength(1);
  });

  it("shows the server's future renewal and zero immediate credits without inferring present activation", async () => {
    const item = { ...second, conditions: { ...second.conditions, endDate: "2032-05-01", estimatedAmountEur: "48.00" } };
    const { server } = confirmationHttp(item);
    server.confirmed = { ...confirmed, requestId: second.id, membershipId: active.id, startDate: "2031-11-01", endDate: "2032-05-01", confirmedAmountEur: "48.00", creditsAssigned: 0 };
    await beginConfirmation("Eva"); await sendConfirmation(); await screen.findByText("No hay solicitudes pendientes en esta página.");
    const output = within(screen.getByRole("region", { name: "Membresía confirmada" }));
    expect(output.getByText(active.id)).toBeVisible(); expect(output.getByText("01/11/2031")).toBeVisible(); expect(output.getByText("01/05/2032")).toBeVisible();
    expect(output.getByText("0")).toBeVisible(); expect(output.queryByText("Membresía activa")).not.toBeInTheDocument();
  });

  it("does not offer confirmation when the user must accept new conditions", async () => {
    const { fetch } = confirmationHttp({ ...pending, requiresAcceptance: true }); page(); await requestButton("Zoe"); await select("Zoe");
    expect(review().getByText(/necesita una nueva aceptación/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Revisar confirmación" })).not.toBeInTheDocument(); expect(writes(fetch)).toHaveLength(0);
  });

  it("recovers a 409 with the current version and requires a new review before any explicit retry", async () => {
    let calls = 0;
    client.setQueryData(sessionKey, authenticated); client.setQueryData(membershipKey(pending.applicant.id), { marker: "previous" });
    const { fetch } = confirmationHttp(pending, ({ server }) => {
      if (calls++ === 0) {
        server.items = [{ ...pending, conditionsVersion: 3, acceptedVersion: 3, conditions: { ...pending.conditions, estimatedAmountEur: "52.13", endDate: "2031-05-01", referenceDate: "2030-10-16" } }];
        return problem(409);
      }
      server.items = []; return Response.json({ ...confirmed, endDate: "2031-05-01", confirmedAmountEur: "52.13" });
    }); await beginConfirmation(); await sendConfirmation();
    await screen.findByText(/La solicitud aparece pendiente en la consulta actual/u);
    expect(client.getQueryState(membershipKey(pending.applicant.id)).isInvalidated).toBe(true);
    expect(screen.queryByRole("button", { name: "Confirmar membresía" })).not.toBeInTheDocument(); expect(writes(fetch)).toHaveLength(1);
    expect(review().getByText("52,13 €")).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Revisar confirmación" }));
    expect(screen.getByText(/Solicitud .*Versión 3/u)).toBeVisible(); expect(writes(fetch)).toHaveLength(1);
    await sendConfirmation(); await screen.findByRole("region", { name: "Membresía confirmada" });
    expect(writes(fetch).map(([, options]) => JSON.parse(options.body))).toEqual([{ conditionsVersion: 2 }, { conditionsVersion: 3 }]);
  });

  it.each(["network", "500", "invalid response"])("keeps a disappeared request unverified after %s, without replaying confirmation", async fault => {
    const { fetch } = confirmationHttp(pending, ({ server }) => {
      server.items = [];
      if (fault === "network") throw new TypeError("private-marker");
      return fault === "500" ? problem(500) : Response.json({ ...confirmed, creditsAssigned: "619" });
    }); await beginConfirmation(); await sendConfirmation();
    await screen.findByText(/Su ausencia no demuestra una confirmación/u);
    expect(screen.getByText(/Solicitud .*Zoe Ríos.*Versión revisada 2/u)).toHaveTextContent(pending.id);
    expect(screen.queryByRole("region", { name: "Membresía confirmada" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar membresía" })).not.toBeInTheDocument();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument(); expect(writes(fetch)).toHaveLength(1);
    await userEvent.setup().click(screen.getByRole("button", { name: "Consultar estado de nuevo" }));
    await screen.findByText(/El resultado del envío sigue sin verificarse/u); expect(writes(fetch)).toHaveLength(1);
    expect(fetch.mock.calls.filter(([path]) => path === listPath(1))).toHaveLength(3);
  });

  it("requires a fresh review after a successful check still finds the request pending", async () => {
    let calls = 0;
    const { fetch } = confirmationHttp(pending, ({ server }) => {
      if (calls++ === 0) throw new TypeError("offline");
      server.items = []; return Response.json(confirmed);
    }); await beginConfirmation(); await sendConfirmation();
    await screen.findByText(/La solicitud aparece pendiente en la consulta actual/u);
    expect(screen.queryByRole("button", { name: "Confirmar membresía" })).not.toBeInTheDocument(); expect(writes(fetch)).toHaveLength(1);
    await userEvent.setup().click(screen.getByRole("button", { name: "Revisar confirmación" })); await sendConfirmation();
    await screen.findByRole("region", { name: "Membresía confirmada" }); expect(writes(fetch)).toHaveLength(2);
  });

  it("keeps writes blocked after failed recovery until the administrator explicitly checks state", async () => {
    const { fetch, server } = confirmationHttp(pending, ({ server }) => { server.failReads = true; throw new TypeError("offline"); });
    await beginConfirmation(); await sendConfirmation();
    await screen.findByRole("button", { name: "Consultar estado de nuevo" });
    expect(screen.getByRole("button", { name: "Reintentar solicitudes" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Revisar confirmación" })).not.toBeInTheDocument();
    server.failReads = false; await userEvent.setup().click(screen.getByRole("button", { name: "Consultar estado de nuevo" }));
    await screen.findByText(/La solicitud aparece pendiente en la consulta actual/u); expect(writes(fetch)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Revisar confirmación" })).toBeEnabled();
  });

  it("retains acknowledged success when refreshing the list fails", async () => {
    const { fetch, server } = confirmationHttp(pending, ({ server }) => { server.items = []; server.failReads = true; return Response.json(confirmed); });
    await beginConfirmation(); await sendConfirmation();
    expect(await screen.findByRole("region", { name: "Membresía confirmada" })).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido consultar las solicitudes.");
    server.failReads = false; await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar solicitudes" }));
    await screen.findByText("No hay solicitudes pendientes en esta página.");
    expect(screen.getByRole("region", { name: "Membresía confirmada" })).toBeVisible(); expect(writes(fetch)).toHaveLength(1);
  });

  it.each([401, 403])("uses administrative access recovery and purges private data after confirmation returns %s", async status => {
    const { server } = confirmationHttp(pending, () => { if (status === 401) server.session = anonymousSession; return problem(status); });
    await beginConfirmation(); await sendConfirmation();
    if (status === 401) await screen.findByRole("form", { name: "Inicio de sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(client.getQueryData(listKey(actor.id, 1))).toBeUndefined();
    expect(document.body).not.toHaveTextContent(pending.applicant.email); expect(screen.queryByRole("region", { name: "Membresía confirmada" })).not.toBeInTheDocument();
  });

  it("does not send a confirmation if CSRF cannot be obtained", async () => {
    const { fetch } = confirmationHttp(); await beginConfirmation(); fetch.mockRejectedValueOnce(new TypeError("offline")); await sendConfirmation();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido preparar la confirmación."); expect(writes(fetch)).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Confirmar membresía" })).not.toBeInTheDocument();
  });

  it.each(["logout", "change"])("ignores a late confirmation response after session %s", async transition => {
    let finish, signal;
    const { fetch, server } = confirmationHttp(pending, ({ options }) => new Promise(resolve => { finish = resolve; signal = options.signal; }));
    await beginConfirmation(); await sendConfirmation(); await waitFor(() => expect(finish).toBeTypeOf("function"));
    server.session = transition === "logout" ? anonymousSession : { authenticated: true, user: { ...actor, id: "26", name: "Otra administradora" } };
    await act(async () => { await replaceSession(client, server.session); });
    await waitFor(() => expect(signal.aborted).toBe(true)); await act(async () => { finish(Response.json(confirmed)); });
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: membershipRequestsKey(actor.id) })).toHaveLength(0));
    expect(screen.queryByRole("region", { name: "Membresía confirmada" })).not.toBeInTheDocument(); expect(writes(fetch)).toHaveLength(1);
    if (transition === "logout") await screen.findByRole("form", { name: "Inicio de sesión" });
    else {
      server.items = []; await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
      await screen.findByText("No hay solicitudes pendientes en esta página."); expect(client.getQueryData(listKey("26", 1))).toEqual(result([]));
    }
  });
});
