import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, createMemoryRouter, RouterProvider } from "react-router";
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
    if (url === "/api/v1/admin/establishments") return Promise.resolve(Response.json({ items: [{ id, tradeName: "Local", address: "Calle", active: false }, { id: "2", tradeName: "Sevilla", address: "Calle", active: true }] }));
    if (url.endsWith("/operational-info")) return Promise.resolve(Response.json({ tradeName: url.includes("/2/") ? "Sevilla" : "Local", openingHours: null, contactPhone: null, contactEmail: null, operationalNotices: null, services: [] }));
    if (url === "/api/v1/admin/dashboard") return Promise.resolve(Response.json({ indicators: { activeEstablishments: 1, activeUsers: 1, pendingMembershipRequests: 0, publishedRoutes: 0 }, pendingMembershipRequests: [], recentOperations: [] }));
    if (url.endsWith("/dashboard")) return Promise.resolve(reply(url));
    throw new Error(`Unexpected ${url}`);
  }); vi.stubGlobal("fetch", fetch);
});
afterEach(() => { client.clear(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
it("redirects the assigned manager and preserves eight sections", async () => {
  mount("/gestion"); expect(await screen.findByText("1200", { selector: "dd" }, { timeout: 5000 })).toBeVisible();
  expect(screen.getByText("08", { selector: "dd" })).toBeVisible();
  expect(screen.getAllByRole("term")).toHaveLength(4);
  expect(screen.getByLabelText("Total de próximos bloques: 0")).toHaveTextContent("00 bloques");
  const nav = screen.getByRole("navigation", { name: "Gestión del establecimiento" });
  expect(await within(nav).findByText("Local")).toBeVisible();
  expect(within(nav).queryByRole("button", { name: "Local" })).not.toBeInTheDocument();
  expect(within(nav).getAllByRole("link")).toHaveLength(8); expect(within(nav).getByRole("link", { name: "Resumen" })).toHaveAttribute("aria-current", "page");
  expect(fetch.mock.calls.every(([, options]) => !options?.method || options.method === "GET")).toBe(true);
});
it("keeps the shared layout mounted while navigating within the same establishment", async () => {
  mount(); await screen.findByText("1200", { selector: "dd" });
  const nav = screen.getByRole("navigation", { name: "Gestión del establecimiento" });
  await userEvent.click(within(nav).getByRole("link", { name: "Información" }));
  expect(screen.getByRole("heading", { name: "Información", level: 1 })).toBeVisible();
  expect(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).toBe(nav);
  expect(within(nav).getByRole("link", { name: "Información" })).toHaveAttribute("aria-current", "page");
  expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/auth/session")).toHaveLength(1);
  await userEvent.click(within(nav).getByRole("link", { name: "Resumen" }));
  expect(await screen.findByText("1200", { selector: "dd" })).toBeVisible();
});
it.each([null, "ordinary"])("keeps the contextual entry without local operations for %s", async role => {
  user = { ...actor, administrativeRole: role === null ? "establishment_manager" : null, managedEstablishmentId: null }; mount("/gestion");
  expect(await screen.findByText(role === null ? "No tienes un establecimiento asignado." : /Acceso denegado/)).toBeVisible(); expect(fetch).toHaveBeenCalledOnce();
});
it("lets the administrator select inactive establishments", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null }; mount("/gestion");
  const option = await screen.findByRole("link", { name: "Local · Inactivo" });
  option.focus(); expect(option).toHaveFocus();
  await userEvent.keyboard("{Enter}"); expect(await screen.findByText("1200", { selector: "dd" })).toBeVisible();
});
it("opens and closes the shared selector over the existing dashboard", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null };
  mount(); await screen.findByText("1200", { selector: "dd" });
  const trigger = await screen.findByRole("button", { name: "Local" });
  await userEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Selecciona un establecimiento" });
  expect(await within(dialog).findByRole("link", { name: "Local · Inactivo" })).toBeVisible();
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus(); expect(screen.getByText("1200", { selector: "dd" })).toBeVisible();
});
it("keeps the active section when changing establishment", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null };
  mount(`/gestion/establecimientos/${id}/creditos`);
  await userEvent.click(await screen.findByRole("button", { name: "Local" }));
  const dialog = await screen.findByRole("dialog", { name: "Selecciona un establecimiento" });
  await userEvent.click(await within(dialog).findByRole("link", { name: "Sevilla · Activo" }));
  await screen.findByRole("button", { name: "Sevilla" });
  expect(window.location.pathname).toBe("/gestion/establecimientos/2/creditos");
  expect(screen.getByRole("heading", { name: "Créditos promocionales", level: 1 })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Local" })).not.toBeInTheDocument();
});
it("opens the selector from the administrator header without navigating away", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null };
  mount(); await screen.findByText("1200", { selector: "dd" });
  const account = screen.getByRole("button", { name: "Opciones de cuenta de Ana" });
  await userEvent.click(account);
  await userEvent.click(screen.getByRole("link", { name: "Gestionar establecimiento" }));
  const dialog = await screen.findByRole("dialog", { name: "Selecciona un establecimiento" });
  expect(await within(dialog).findByRole("link", { name: "Local · Inactivo" })).toBeVisible();
  expect(window.location.pathname).toBe(`/gestion/establecimientos/${id}`);
  await userEvent.click(within(dialog).getByRole("button", { name: "Cerrar ventana" }));
  expect(account).toHaveFocus();
});
it("selects an establishment from the header while in administration", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null };
  mount("/admin");
  await screen.findByText("No hay operaciones recientes.");
  await userEvent.click(screen.getByRole("button", { name: "Opciones de cuenta de Ana" }));
  await userEvent.click(screen.getByRole("link", { name: "Gestionar establecimiento" }));
  const dialog = await screen.findByRole("dialog", { name: "Selecciona un establecimiento" });
  await userEvent.click(await within(dialog).findByRole("link", { name: "Local · Inactivo" }));
  expect(await screen.findByText("1200", { selector: "dd" })).toBeVisible();
  expect(window.location.pathname).toBe(`/gestion/establecimientos/${id}`);
});
it("rejects a manager in another context", async () => {
  mount("/gestion/establecimientos/2"); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch).toHaveBeenCalledOnce();
});
it("shows activities, UTC dates in Madrid and contextual parking links", async () => {
  reply = () => Response.json({ ...data, indicators: { ...data.indicators, upcomingParkingBlocks: 12 }, upcomingActivities: [{ type: "ride", id: "9223372036854775807", title: "Salida de prueba", startsAt: "2030-01-01T12:00:00Z", publicationStatus: "published", cancelled: false }],
    upcomingParkingBlocks: [{ id: "31", startsAt: "2030-01-01T12:00:00Z", endsAt: "2030-01-01T13:00:00Z", capacity: 10, availablePlaces: 3, creditCost: 0, cancelled: false }] });
  mount(); expect(await screen.findByRole("link", { name: /Salida: Salida de prueba/ })).toHaveAttribute("href", `/gestion/establecimientos/${id}/salidas`);
  expect(screen.getByText(/Publicado/)).toHaveTextContent("No cancelado");
  expect(screen.getAllByText(/13:00/)).toHaveLength(2);
  const block = screen.getByRole("button", { name: "Consultar bloque 31" });
  expect(block).toHaveTextContent("01/01/2030 13:00 – 14:00");
  expect(within(block).getByRole("progressbar", { name: "Ocupación: 7 de 10 plazas" })).toHaveAttribute("aria-valuenow", "7");
  expect(within(block).getByText("0 créditos")).toBeVisible();
  expect(within(block).queryByText("No cancelado")).not.toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Próximos bloques" })).getByLabelText("Total de próximos bloques: 12")).toHaveTextContent("12 bloques");
  expect(within(screen.getByRole("region", { name: "Próximos bloques" })).queryByRole("link", { name: "Ver aparcamiento" })).not.toBeInTheDocument();
  expect(screen.queryByText("Próximos bloques de aparcamiento", { selector: "dt" })).not.toBeInTheDocument();
});
it("hides the previous establishment while loading a new context", async () => {
  user = { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null };
  let resolve; reply = url => url.includes("/2/") ? new Promise(done => { resolve = done; }) : Response.json(data);
  mount(); await screen.findByText("1200", { selector: "dd" });
  await act(async () => { window.history.pushState(null, "", "/gestion/establecimientos/2"); window.dispatchEvent(new PopStateEvent("popstate")); });
  await screen.findByText("Cargando resumen…"); expect(screen.queryByText("1200", { selector: "dd" })).not.toBeInTheDocument();
  await act(async () => resolve(Response.json({ ...data, establishmentId: "2", indicators: { ...data.indicators, promotionalBalance: 0 } })));
  expect(await within((await screen.findByText("Saldo promocional")).parentElement).findByText("00", { selector: "dd" })).toBeVisible();
});
it("recovers failed reads and shows confirmed zero", async () => {
  reply = () => Response.json({}, { status: 500 }); mount(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido");
  reply = () => Response.json({ ...data, indicators: Object.fromEntries(Object.keys(data.indicators).map(key => [key, 0])) });
  await userEvent.click(screen.getByRole("button", { name: "Reintentar resumen" })); expect(await within((await screen.findByText("Saldo promocional")).parentElement).findByText("00", { selector: "dd" })).toBeVisible(); expect(screen.getByText("No hay próximas actividades.")).toBeVisible();
});
it("rejects a block whose availability exceeds its capacity", async () => {
  reply = () => Response.json({ ...data, upcomingParkingBlocks: [{ id: "31", startsAt: "2030-01-01T12:00:00Z", endsAt: "2030-01-01T13:00:00Z", capacity: 10, availablePlaces: 11, creditCost: 0, cancelled: false }] });
  mount(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar el resumen.");
});
it("shows the end date when a block crosses a calendar day in Madrid", async () => {
  reply = () => Response.json({ ...data, upcomingParkingBlocks: [{ id: "5", startsAt: "2030-01-01T22:00:00Z", endsAt: "2030-01-01T23:30:00Z", capacity: 5, availablePlaces: 5, creditCost: 3, cancelled: false }] });
  mount(); const block = await screen.findByRole("button", { name: "Consultar bloque 5" });
  expect(block).toHaveTextContent("01/01/2030 23:00 – 02/01/2030 00:30");
  expect(within(block).getByRole("progressbar", { name: "Ocupación: 0 de 5 plazas" })).toBeVisible();
});
it("opens and closes the selected block detail over the dashboard without navigating", async () => {
  const item = { id: "31", startsAt: "2030-01-01T12:00:00Z", endsAt: "2030-01-01T13:00:00Z", capacity: 10, availablePlaces: 3, creditCost: 0, cancelled: false };
  reply = () => Response.json({ ...data, upcomingParkingBlocks: [item] });
  const previous = fetch.getMockImplementation();
  fetch.mockImplementation(url => url.endsWith("/parking-blocks/31")
    ? Promise.resolve(Response.json({ ...item, establishmentId: id, acceptingReservations: true })) : previous(url));
  const path = `/gestion/establecimientos/${id}`;
  const router = createMemoryRouter([{ path: "*", element: <App /> }], { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const trigger = await screen.findByRole("button", { name: "Consultar bloque 31" });
  await userEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Bloque de aparcamiento 031" });
  expect(await within(dialog).findByLabelText("Capacidad")).toHaveValue("10");
  expect(router.state.location.pathname).toBe(path);
  await userEvent.click(within(dialog).getByRole("button", { name: "Cerrar ventana" }));
  expect(screen.queryByRole("dialog", { name: "Bloque de aparcamiento 031" })).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe(path);
});
it.each([401, 403])("clears private queries after %s", async status => {
  reply = () => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } }); mount();
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("/dashboard"))).toBe(true));
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: ["private", "establishmentDashboard"] })).toHaveLength(0));
});
