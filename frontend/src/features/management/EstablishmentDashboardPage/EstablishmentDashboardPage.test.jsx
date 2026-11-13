import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import App from "../../../app/App/App.jsx";
const id = "9007199254740993";
const actor = { id: "25", name: "Ana", administrativeRole: "establishment_manager", managedEstablishmentId: id };
const data = { establishmentId: id, indicators: { upcomingEvents: 8, upcomingRides: 0, futureConfirmedReservations: 7, upcomingParkingBlocks: 0, promotionalBalance: 1200 }, upcomingActivities: [], upcomingParkingBlocks: [] };
let client, fetch, user, reply;
function mount(path = `/gestion/establecimientos/${id}`) { window.history.replaceState(null, "", path); return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>); }
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); user = actor; reply = () => Response.json(data);
  fetch = vi.fn(url => {
    if (url === "/api/v1/auth/session") return Promise.resolve(Response.json({ authenticated: true, user }));
    if (url === "/api/v1/admin/establishments") return Promise.resolve(Response.json({ items: [{ id, tradeName: "Local", address: "Calle", active: false }] }));
    if (url.endsWith("/dashboard")) return Promise.resolve(reply(url));
    throw new Error(`Unexpected ${url}`);
  }); vi.stubGlobal("fetch", fetch);
});
afterEach(() => { client.clear(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
it("redirects the assigned manager and preserves eight sections", async () => {
  mount("/gestion"); expect(await screen.findByText("1200 créditos")).toBeVisible();
  expect(screen.getByText("8", { selector: "dd" })).toBeVisible();
  const nav = screen.getByRole("navigation", { name: "Gestión del establecimiento" });
  expect(within(nav).getAllByRole("link")).toHaveLength(8); expect(within(nav).getByRole("link", { name: "Resumen" })).toHaveAttribute("aria-current", "page");
  expect(fetch.mock.calls.every(([, options]) => !options?.method || options.method === "GET")).toBe(true);
});
it.each([null, "ordinary"])("keeps the contextual entry without local operations for %s", async role => {
  user = { ...actor, administrativeRole: role === null ? "establishment_manager" : null, managedEstablishmentId: null }; mount("/gestion");
  expect(await screen.findByText(role === null ? "No tienes un establecimiento asignado." : /Acceso denegado/)).toBeVisible(); expect(fetch).toHaveBeenCalledOnce();
});
it("lets the administrator select inactive establishments", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null }; mount("/gestion");
  await userEvent.click(await screen.findByRole("link", { name: "Local · Inactivo" })); expect(await screen.findByText("1200 créditos")).toBeVisible();
});
it("rejects a manager in another context", async () => {
  mount("/gestion/establecimientos/2"); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch).toHaveBeenCalledOnce();
});
it("shows activities, UTC dates in Madrid and contextual parking links", async () => {
  reply = () => Response.json({ ...data, upcomingActivities: [{ type: "ride", id: "9223372036854775807", title: "Salida de prueba", startsAt: "2030-01-01T12:00:00Z", publicationStatus: "published", cancelled: false }],
    upcomingParkingBlocks: [{ id: "31", startsAt: "2030-01-01T12:00:00Z", endsAt: "2030-01-01T13:00:00Z", cancelled: false }] });
  mount(); expect(await screen.findByText(/Salida: Salida de prueba/)).toHaveAttribute("href", `/gestion/establecimientos/${id}/salidas`);
  expect(screen.getByText(/Publicado/)).toHaveTextContent("13:00");
  expect(screen.getByRole("link", { name: /Bloque 31/ })).toHaveAttribute("href", `/gestion/establecimientos/${id}/aparcamiento`);
});
it("hides the previous establishment while loading a new context", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null };
  let resolve; reply = url => url.includes("/2/") ? new Promise(done => { resolve = done; }) : Response.json(data);
  mount(); await screen.findByText("1200 créditos");
  await act(async () => { window.history.pushState(null, "", "/gestion/establecimientos/2"); window.dispatchEvent(new PopStateEvent("popstate")); });
  await screen.findByText("Cargando resumen…"); expect(screen.queryByText("1200 créditos")).not.toBeInTheDocument();
  await act(async () => resolve(Response.json({ ...data, establishmentId: "2", indicators: { ...data.indicators, promotionalBalance: 0 } })));
  expect(await screen.findByText("0 créditos")).toBeVisible();
});
it("recovers failed reads and shows confirmed zero", async () => {
  reply = () => Response.json({}, { status: 500 }); mount(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido");
  reply = () => Response.json({ ...data, indicators: Object.fromEntries(Object.keys(data.indicators).map(key => [key, 0])) });
  await userEvent.click(screen.getByRole("button", { name: "Reintentar resumen" })); expect(await screen.findByText("0 créditos")).toBeVisible(); expect(screen.getByText("No hay próximas actividades.")).toBeVisible();
});
it.each([401, 403])("clears private queries after %s", async status => {
  reply = () => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } }); mount();
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("/dashboard"))).toBe(true));
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: ["private", "establishmentDashboard"] })).toHaveLength(0));
});
