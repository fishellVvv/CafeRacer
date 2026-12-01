import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { sessionKey } from "../../auth/session.js";
import { parkingKey } from "../parking.js";

const actor = { id: "5", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const session = { authenticated: true, user: actor }, token = "x".repeat(43);
const block = { id: "11", establishmentId: "7", startsAt: "2030-06-01T08:00:00.000Z", endsAt: "2030-06-01T09:00:00.000Z",
  capacity: 4, availablePlaces: 4, creditCost: 0, cancelled: false, acceptingReservations: true };
const venue = { id: "7", tradeName: "CafeRacer Centro", address: "Calle de prueba", latitude: 40, longitude: -3,
  description: null, services: [] };
const management = "/gestion/establecimientos/7/aparcamiento", api = "/api/v1/establishments/7/parking-blocks";
const problem = status => Response.json({ status }, { status, headers: { "content-type": "application/problem+json" } });
let client, user;
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname + location.search}</output>; }
function page(path = "/aparcamiento?establecimiento=7") {
  const router = createMemoryRouter([{ path: "*", element: <><App /><Location /></> }], { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}
function http({ context = session, handle, sessionResponse, csrfResponse } = {}) {
  const fetch = vi.fn(async (path, options) => {
    if (path === "/api/v1/auth/session") return sessionResponse ? sessionResponse() : Response.json(context);
    if (path === "/api/v1/auth/csrf") return csrfResponse ? csrfResponse() : Response.json({ csrfToken: token });
    if (path === "/api/v1/establishments") return Response.json({ items: [venue] });
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [{ id: "7", tradeName: venue.tradeName, address: venue.address, active: true },
      { id: "8", tradeName: "CafeRacer Norte", address: "Calle Norte", active: false }] });
    const response = await handle?.(path, options); if (response) return response;
    if (path === api || path.startsWith("/api/v1/establishments/7/parking-availability?")) return Response.json({ items: [block] });
    if (path === api + "/11") return Response.json(block);
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}
const manager = { authenticated: true, user: { ...actor, administrativeRole: "establishment_manager", managedEstablishmentId: "7" } };
const admin = { authenticated: true, user: { ...actor, administrativeRole: "general_administrator" } };
async function createForm() {
  await user.click(await screen.findByRole("button", { name: "Crear bloque", exact: true }));
  fireEvent.change(screen.getByLabelText("Inicio (Europe/Madrid)"), { target: { value: "2030-06-02T10:00" } });
  fireEvent.change(screen.getByLabelText("Fin (Europe/Madrid)"), { target: { value: "2030-06-02T11:00" } });
  await user.type(screen.getByLabelText("Capacidad", { exact: true }), "8");
}
beforeEach(() => { client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }); user = userEvent.setup(); });

describe("IF-18 / R09F02 consultation and private navigation with controlled HTTP", () => {
  it("waits for entry verification before showing private data and queries availability without membership", async () => {
    let resolve; const fetch = http({ sessionResponse: () => new Promise(done => { resolve = done; }) });
    client.setQueryData(sessionKey, session); client.setQueryData([...parkingKey(actor.id), "availability", "7", "2030-06-01"], { items: [block] });
    page(); await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(screen.queryByText("4 plazas")).not.toBeInTheDocument();
    await act(async () => resolve(Response.json(session)));
    await screen.findByRole("list", { name: "Bloques de aparcamiento disponibles" });
    expect(screen.getByRole("combobox", { name: "Establecimiento" })).toHaveTextContent("CafeRacer Centro");
    expect(screen.getByText("Coste: 0 créditos")).toBeVisible();
    expect(screen.queryByRole("button", { name: /reservar|cancelar/u })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2030-06-01" } });
    await waitFor(() => expect(fetch.mock.calls.some(([path]) => path.endsWith("parking-availability?date=2030-06-01"))).toBe(true));
  });
  it("distinguishes complete, started and empty blocks and does not request an invalid preselection", async () => {
    const fetch = http({ handle: path => path.includes("parking-availability") ? Response.json({ items: path.endsWith("date=2030-06-02") ? [] : [
      { ...block, availablePlaces: 0, acceptingReservations: false },
      { ...block, id: "12", startsAt: "2020-01-01T08:00:00Z", endsAt: "2020-01-01T09:00:00Z", acceptingReservations: false }] }) : undefined });
    page("/aparcamiento?establecimiento=01"); await screen.findByLabelText("Establecimiento");
    expect(fetch.mock.calls.some(([path]) => path.includes("parking-availability"))).toBe(false);
    expect(screen.getByRole("alert")).toHaveTextContent("no es válido");
    await user.click(screen.getByRole("combobox", { name: "Establecimiento" }));
    await user.click(screen.getByRole("option", { name: "CafeRacer Centro" }));
    expect(await screen.findByText("Completo")).toBeVisible(); expect(screen.getByText("Finalizado")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2030-06-02" } });
    expect(await screen.findByText("No hay bloques de aparcamiento para esta fecha.")).toBeVisible();
  });
  it("preserves validated establishment context when redirecting to login", async () => {
    http({ context: { authenticated: false, user: null } }); page();
    await screen.findByRole("heading", { name: "Iniciar sesión", exact: true });
    expect(new URLSearchParams(screen.getByTestId("location").textContent.split("?")[1]).get("returnTo")).toBe("/aparcamiento?establecimiento=7");
  });
  it("clears private data on lost authorization and exposes a session recheck", async () => {
    http({ handle: path => path.includes("parking-availability") ? problem(403) : undefined });
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: parkingKey(actor.id) })).toHaveLength(0));
    expect(screen.getByRole("button", { name: "Comprobar sesión" })).toBeVisible();
  });
});

describe("IF-23 / R09F03–F04 management with controlled HTTP", () => {
  it.each([manager, admin])("shows the seven management sections for $user.administrativeRole", async context => {
    http({ context }); page(management);
    const nav = within(await screen.findByRole("navigation", { name: "Gestión del establecimiento" }));
    expect(nav.getAllByRole("link").map(link => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Resumen", "/gestion/establecimientos/7"], ["Información", "/gestion/establecimientos/7/informacion"], ["Eventos", "/gestion/establecimientos/7/eventos"],
      ["Salidas", "/gestion/establecimientos/7/salidas"], ["Rutas", "/gestion/establecimientos/7/rutas"],
      ["Aparcamiento", management], ["Reservas y participantes", "/gestion/establecimientos/7/reservas"],
      ["Créditos promocionales", "/gestion/establecimientos/7/creditos"],
    ]);
    expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", management);
    expect(screen.queryByRole("navigation", { name: "Navegación de gestión de aparcamiento" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Disponibilidad del establecimiento" })).toHaveAttribute("href", "/aparcamiento?establecimiento=7");
    expect(await screen.findByRole("button", { name: "Crear bloque", exact: true })).toBeVisible();
  });
  it.each([session, { authenticated: true, user: { ...manager.user, managedEstablishmentId: "8" } }])("denies a session outside the authorized establishment", async context => {
    const fetch = http({ context }); page(management);
    expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(screen.queryByRole("navigation", { name: "Gestión del establecimiento" })).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([path]) => path.includes("parking-blocks"))).toBe(false);
  });
  it("creates with Madrid instants and CSRF, then edits with only changed fields and no manager reassignment", async () => {
    let items = [block], created;
    const fetch = http({ context: manager, handle: (path, options) => {
      if (path === api && options?.method === "POST") {
        const data = JSON.parse(options.body); created = { ...block, ...data, id: "22", availablePlaces: data.capacity }; items = [...items, created];
        return Response.json(created, { status: 201 });
      }
      if (path === api) return Response.json({ items });
      if (path === api + "/22") {
        if (options?.method === "PATCH") { created = { ...created, ...JSON.parse(options.body), availablePlaces: 9 }; items = [block, created]; }
        return Response.json(created);
      }
    } });
    page(management); await createForm();
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    await screen.findByRole("heading", { name: "Detalle del bloque 22" });
    const post = fetch.mock.calls.find(([path, options]) => path === api && options?.method === "POST");
    expect(JSON.parse(post[1].body)).toEqual({ startsAt: "2030-06-02T08:00:00Z", endsAt: "2030-06-02T09:00:00Z", capacity: 8, creditCost: 0 });
    expect(post[1].headers["X-CSRF-Token"]).toBe(token);
    await user.click(screen.getByRole("button", { name: "Editar bloque" }));
    expect(screen.queryByLabelText("Establecimiento de destino")).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("Capacidad", { exact: true })); await user.type(screen.getByLabelText("Capacidad", { exact: true }), "9");
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    await screen.findByRole("heading", { name: "Detalle del bloque 22" });
    expect(JSON.parse(fetch.mock.calls.find(([path, options]) => path === api + "/22" && options?.method === "PATCH")[1].body)).toEqual({ capacity: 9 });
  });

  it("preserves an original microsecond instant when editing only capacity", async () => {
    const precise = { ...block, startsAt: "2030-06-01T08:00:00.000001Z" };
    const fetch = http({ context: manager, handle: (path, options) => path === api + "/11"
      ? Response.json(options?.method === "PATCH" ? { ...precise, capacity: 5, availablePlaces: 5 } : precise) : undefined });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Editar bloque" }));
    expect(screen.getByLabelText("Inicio (Europe/Madrid)")).not.toHaveValue("");
    await user.clear(screen.getByLabelText("Capacidad", { exact: true })); await user.type(screen.getByLabelText("Capacidad", { exact: true }), "5");
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    await screen.findByRole("heading", { name: "Detalle del bloque 11" });
    expect(JSON.parse(fetch.mock.calls.find(([path, options]) => path === api + "/11" && options?.method === "PATCH")[1].body)).toEqual({ capacity: 5 });
  });
  it("reassigns only as administrator, navigates to the destination and allows inactive management contexts", async () => {
    let moved = false;
    const fetch = http({ context: admin, handle: (path, options) => {
      if (path === api + "/11" && options?.method === "PATCH") { moved = true; return Response.json({ ...block, establishmentId: "8", acceptingReservations: false }); }
      if (path === "/api/v1/establishments/8/parking-blocks") return Response.json({ items: [{ ...block, establishmentId: "8", acceptingReservations: false }] });
      if (path === "/api/v1/establishments/8/parking-blocks/11") return Response.json({ ...block, establishmentId: "8", acceptingReservations: false });
      if (path === api) return Response.json({ items: moved ? [] : [block] });
    } });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Editar bloque" }));
    await user.selectOptions(await screen.findByLabelText("Establecimiento de destino"), "8");
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/gestion/establecimientos/8/aparcamiento"));
    expect(JSON.parse(fetch.mock.calls.find(([path, options]) => path === api + "/11" && options?.method === "PATCH")[1].body)).toEqual({ establishmentId: "8" });
    expect(await screen.findByRole("heading", { name: "Detalle del bloque 11" })).toBeVisible();
  });
  it("preserves inputs after overlap conflicts, requires a DST occurrence and rejects nonexistent hours before sending", async () => {
    const fetch = http({ context: manager, handle: (path, options) => path === api && options?.method === "POST" ? problem(409) : undefined });
    page(management); await createForm();
    fireEvent.change(screen.getByLabelText("Inicio (Europe/Madrid)"), { target: { value: "2026-03-29T02:30" } });
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    expect(screen.getByText(/no existe en Europe\/Madrid/u)).toBeVisible();
    expect(fetch.mock.calls.some(([, options]) => options?.method === "POST")).toBe(false);
    fireEvent.change(screen.getByLabelText("Inicio (Europe/Madrid)"), { target: { value: "2026-10-25T02:30" } });
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    expect(screen.getByText("Esta hora se repite. Selecciona su desplazamiento UTC.")).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Ocurrencia de inicio"), "2026-10-25T01:30:00Z");
    await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    expect(await screen.findByText(/No se puede guardar: la franja se solapa/u)).toBeVisible();
    expect(screen.getByLabelText("Capacidad", { exact: true })).toHaveValue("8");
  });
  it("does not resend an uncertain creation and offers read-only inspection", async () => {
    const fetch = http({ context: manager, handle: (path, options) => {
      if (path === api && options?.method === "POST") throw new TypeError("Connection lost");
    } });
    page(management); await createForm(); await user.click(screen.getByRole("button", { name: "Guardar bloque" }));
    expect(await screen.findByText(/No se ha podido confirmar el guardado/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Guardar bloque" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
    expect(await screen.findByText(/Consulta el listado y el detalle antes/u)).toBeVisible();
    expect(fetch.mock.calls.filter(([path, options]) => path === api && options?.method === "POST")).toHaveLength(1);
  });
  it("keeps cancelled block details read-only", async () => {
    http({ context: manager, handle: path => path === api + "/11" ? Response.json({ ...block, cancelled: true, acceptingReservations: false }) : undefined });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    expect(await screen.findByText(/Este bloque está cancelado y conserva su historial/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Editar bloque" })).not.toBeInTheDocument();
  });
  it("requires explicit confirmation and updates the cancelled block without a duplicate POST", async () => {
    let current = block, resolve;
    const invalidations = vi.spyOn(client, "invalidateQueries");
    const fetch = http({ context: manager, handle: path => {
      if (path === api + "/11/cancel") return new Promise(done => { resolve = () => { current = { ...block, cancelled: true, acceptingReservations: false }; done(Response.json(current)); }; });
      if (path === api) return Response.json({ items: [current] });
      if (path === api + "/11") return Response.json(current);
    } });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar bloque" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("irreversible");
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/cancel"))).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
    expect(await screen.findByText("Cancelando el bloque…")).toBeVisible();
    expect(screen.getByRole("button", { name: "Editar bloque" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Crear bloque" })).toBeDisabled();
    await act(async () => resolve());
    expect(await screen.findByText(/Este bloque está cancelado y conserva su historial/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cancelar bloque" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar bloque" })).not.toBeInTheDocument();
    const writes = fetch.mock.calls.filter(([path]) => path.endsWith("/cancel"));
    expect(writes).toHaveLength(1); expect(writes[0][1].headers["X-CSRF-Token"]).toBe(token); expect(writes[0][1].body).toBeUndefined();
    expect(invalidations).toHaveBeenCalledWith({ queryKey: parkingKey(actor.id) });
    expect(invalidations).toHaveBeenCalledWith({ queryKey: ["private", "credits", actor.id] });
    expect(invalidations).toHaveBeenCalledWith({ queryKey: ["private", "managed-reservations", actor.id, "7"] });
  });
  it("protects uncertain cancellation until the persisted detail is checked", async () => {
    const fetch = http({ context: manager, handle: (path, options) => {
      if (path === api + "/11/cancel" && options?.method === "POST") throw new TypeError("lost response");
    } });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar bloque" }));
    await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
    expect(await screen.findByText(/El resultado es incierto/u)).toBeVisible();
    expect(screen.getByRole("button", { name: "Crear bloque" })).toBeDisabled();
    await user.click(within(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).getByRole("link", { name: "Información" }));
    expect(await screen.findByRole("dialog", { name: "Operación pendiente" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Continuar aquí" }));
    await user.click(screen.getByRole("button", { name: "Comprobar estado del bloque" }));
    expect(await screen.findByText(/La consulta muestra el bloque sin cancelar/u)).toBeVisible();
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/cancel"))).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Revisar otra vez" })).toBeVisible();
  });
  it("does not offer cancellation for an ended block", async () => {
    const ended = { ...block, startsAt: "2020-01-01T08:00:00Z", endsAt: "2020-01-01T09:00:00Z", acceptingReservations: false };
    http({ context: manager, handle: path => path === api + "/11" ? Response.json(ended) : undefined });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await screen.findByRole("heading", { name: "Detalle del bloque 11" });
    expect(screen.queryByRole("button", { name: "Cancelar bloque" })).not.toBeInTheDocument();
  });

  it("requires an updated detail after a concurrent conflict", async () => {
    const fetch = http({ context: manager, handle: (path, options) => path === api + "/11/cancel" && options?.method === "POST" ? problem(409) : undefined });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar bloque" }));
    await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
    expect(await screen.findByText(/El bloque ha cambiado o ha finalizado/u)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Comprobar estado del bloque" }));
    expect(await screen.findByText(/La consulta muestra el bloque sin cancelar/u)).toBeVisible();
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/cancel"))).toHaveLength(1);
  });
  it.each([401, 403])("clears private data when cancellation loses access (%s)", async status => {
    const fetch = http({ context: manager, handle: (path, options) => path === api + "/11/cancel" && options?.method === "POST" ? problem(status) : undefined });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar bloque" }));
    await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Detalle del bloque 11" })).not.toBeInTheDocument());
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: parkingKey(actor.id) })).toHaveLength(0));
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/cancel"))).toHaveLength(1);
  });

  it("keeps the uncertain cancellation protected when the first detail refresh fails", async () => {
    let reads = 0;
    const fetch = http({ context: manager, handle: (path, options) => {
      if (path === api + "/11/cancel" && options?.method === "POST") throw new TypeError("lost response");
      if (path === api + "/11" && ++reads === 2) return problem(503);
    } });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar bloque" }));
    await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
    expect(await screen.findByText(/El resultado es incierto/u)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Comprobar estado del bloque" }));
    expect(await screen.findByText(/No se ha podido comprobar el estado/u)).toBeVisible();
    expect(screen.getByRole("button", { name: "Crear bloque" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Editar bloque" })).toBeDisabled();
    await user.click(within(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).getByRole("link", { name: "Información" }));
    expect(await screen.findByRole("dialog", { name: "Operación pendiente" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Continuar aquí" }));
    await user.click(screen.getByRole("button", { name: "Comprobar estado del bloque" }));
    expect(await screen.findByText(/La consulta muestra el bloque sin cancelar/u)).toBeVisible();
    expect(screen.getByRole("button", { name: "Crear bloque" })).toBeEnabled();
    expect(fetch.mock.calls.filter(([path]) => path === api + "/11/cancel")).toHaveLength(1);
  });
  it("does not submit if the session changes while CSRF is being obtained", async () => {
    let resolveCsrf;
    const fetch = http({ context: manager, csrfResponse: () => new Promise(resolve => { resolveCsrf = resolve; }) });
    page(management); await user.click(await screen.findByRole("button", { name: "Consultar bloque 11" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar bloque" }));
    await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
    await waitFor(() => expect(resolveCsrf).toBeTypeOf("function"));
    await act(async () => { client.setQueryData(sessionKey, { authenticated: true, user: { ...manager.user, id: "6" } }); });
    await act(async () => resolveCsrf(Response.json({ csrfToken: token })));
    expect(fetch.mock.calls.filter(([path]) => path === api + "/11/cancel")).toHaveLength(0);
  });

});
