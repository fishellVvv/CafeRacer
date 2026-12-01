import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { sessionKey, replaceSession } from "../../auth/session.js";
import { dashboardKey } from "./dashboard.js";
const actor = { id: "25", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const session = { authenticated: true, user: actor }, big = "9223372036854775807";
const human = { id: big, occurredAt: "2030-01-01T12:00:00Z", operationType: "update", origin: "human", responsibleUser: { id: "9007199254740993", name: "Autor", lastName: "Actual" }, systemOrigin: null, resource: { type: "route", id: big } };
const data = { indicators: { activeEstablishments: 7, activeUsers: 20, pendingMembershipRequests: 8, publishedRoutes: 6 }, pendingMembershipRequests: [{ id: big, plan: "semiannual", status: "pending", requestedAt: "2030-01-01T12:00:00Z", applicantId: big, applicantName: "Eva", applicantLastName: "Prueba" }], recentOperations: [human, { ...human, id: "12", origin: "system", responsibleUser: null, systemOrigin: "maintenance" }] };
let client, fetch, sessionReply, reply;
function mount() { window.history.replaceState(null, "", "/admin"); return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>); }
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); sessionReply = () => Response.json(session); reply = () => Response.json(data);
  fetch = vi.fn((url, options) => {
    if (url === "/api/v1/auth/session") return Promise.resolve(sessionReply());
    if (url === "/api/v1/admin/dashboard") return Promise.resolve(reply(options));
    throw new Error(`Unexpected ${url}`);
  }); vi.stubGlobal("fetch", fetch);
});
afterEach(() => { client.clear(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
it("revalidates session before fetching cached private data", async () => {
  client.setQueryData(sessionKey, session); let resolve;
  sessionReply = () => new Promise(done => { resolve = done; }); mount();
  await waitFor(() => expect(fetch).toHaveBeenCalledOnce()); expect(screen.queryByText("Eva Prueba")).not.toBeInTheDocument();
  await act(async () => resolve(Response.json(session))); expect(await screen.findByText("Eva Prueba")).toBeVisible();
  expect(client.getQueryCache().find({ queryKey: dashboardKey(actor.id) }).meta.private).toBe(true);
});
it("shows exact indicators, minimal lists, origins, dates and eight navigation destinations", async () => {
  mount(); expect(await screen.findByText("Eva Prueba")).toBeVisible();
  for (const value of ["07", "20", "08", "06"]) expect(screen.getByText(value, { selector: "dd" })).toBeVisible();
  expect(screen.getByText(/Semestral/)).toHaveTextContent(big); expect(screen.getByText("Sistema · maintenance")).toBeVisible();
  expect(screen.getAllByText(/13:00/)).toHaveLength(3);
  const nav = within(screen.getByRole("navigation", { name: "Navegación de administración general" }));
  expect(nav.getAllByRole("link")).toHaveLength(8); expect(nav.getByRole("link", { name: "Resumen" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Ver trazabilidad" })).toHaveAttribute("href", "/admin/trazabilidad");
  expect(within(screen.getByRole("region", { name: "Solicitudes de membresía" })).getByRole("link", { name: "Ver membresías" })).toHaveAttribute("href", "/admin/membresias");
  expect(screen.queryByRole("heading", { name: "Accesos rápidos" })).not.toBeInTheDocument();
  expect(fetch.mock.calls.every(([, options]) => !options.method || options.method === "GET")).toBe(true);
  expect(fetch.mock.calls.every(([, options]) => !Object.keys(options.headers ?? {}).some(key => key.toLowerCase() === "x-csrf-token"))).toBe(true);
});
it("keeps navigation mounted and the verified session when switching sections", async () => {
  mount(); await screen.findByText("Eva Prueba");
  const navigation = screen.getByRole("navigation", { name: "Navegación de administración general" });
  await userEvent.click(within(navigation).getByRole("link", { name: "Usuarios" }));
  expect(screen.getByRole("heading", { name: "Usuarios", level: 1 })).toBeVisible();
  expect(screen.getByRole("navigation", { name: "Navegación de administración general" })).toBe(navigation);
  expect(within(navigation).getByRole("link", { name: "Usuarios" })).toHaveAttribute("aria-current", "page");
  expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/auth/session")).toHaveLength(1);
  await userEvent.click(within(navigation).getByRole("link", { name: "Resumen" }));
  expect(await screen.findByText("Eva Prueba")).toBeVisible();
  expect(screen.getByRole("navigation", { name: "Navegación de administración general" })).toBe(navigation);
});
it.each([null, "establishment_manager"])("rejects role %s without reading the dashboard", async administrativeRole => {
  sessionReply = () => Response.json({ authenticated: true, user: { ...actor, administrativeRole } }); mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch).toHaveBeenCalledOnce();
});
it("distinguishes loading, failed reads and confirmed zero/empty lists", async () => {
  let resolve; reply = () => new Promise(done => { resolve = done; }); mount(); await screen.findByText("Cargando resumen administrativo…");
  expect(screen.queryByText("0", { selector: "dd" })).not.toBeInTheDocument();
  await act(async () => resolve(Response.json({}, { status: 500 })));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido");
  reply = () => Response.json({ indicators: Object.fromEntries(Object.keys(data.indicators).map(key => [key, 0])), pendingMembershipRequests: [], recentOperations: [] });
  await userEvent.click(screen.getByRole("button", { name: "Reintentar resumen" }));
  expect(await screen.findByText("No hay operaciones recientes.")).toBeVisible(); expect(screen.getAllByText("00", { selector: "dd" })).toHaveLength(4);
});
it.each(["limit", "requestsLimit", "bigint", "extra"])("rejects incompatible response: %s", async kind => {
  reply = () => Response.json(kind === "requestsLimit" ? { ...data, pendingMembershipRequests: Array(6).fill(data.pendingMembershipRequests[0]) } : kind === "limit" ? { ...data, recentOperations: Array(6).fill(human) } : kind === "bigint" ? { ...data, pendingMembershipRequests: [{ ...data.pendingMembershipRequests[0], id: 123 }] } : { ...data, secret: "not-contractual" });
  mount(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido"); expect(screen.queryByText("Eva Prueba")).not.toBeInTheDocument();
});
it("cancels the pending GET when leaving the dashboard", async () => {
  let signal, resolve; reply = options => { signal = options.signal; return new Promise(done => { resolve = done; }); };
  const view = mount(); await screen.findByText("Cargando resumen administrativo…");
  view.unmount(); expect(signal.aborted).toBe(true);
  await act(async () => resolve(Response.json(data)));
  expect(client.getQueryData(dashboardKey(actor.id))).toBeUndefined();
});
it("hides the old dashboard and clears its cache when the authenticated account changes", async () => {
  mount(); await screen.findByText("Eva Prueba");
  await act(async () => replaceSession(client, { authenticated: true, user: { ...actor, id: "26" } }));
  await waitFor(() => expect(screen.queryByText("Eva Prueba")).not.toBeInTheDocument());
  expect(client.getQueryData(dashboardKey(actor.id))).toBeUndefined();
});
it.each([401, 403])("clears private state on status %s", async status => {
  reply = () => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } }); mount();
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("/dashboard"))).toBe(true));
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: dashboardKey(actor.id) })).toHaveLength(0));
});
