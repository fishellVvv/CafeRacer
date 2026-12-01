import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../app/App/routeElements.jsx";
import { makeActivityDetail, activitySummary } from "../../../tests/fixtures/activity.js";

const base = "/api/v1/establishments/7/events", actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const initial = { type: "event", id: "2", title: "Evento", establishmentId: "7", establishmentName: "Local", startsAt: "2030-06-02T10:00:00.000Z", expectedEndAt: "2030-06-02T12:00:00.000Z", cancelled: false, publicationStatus: "unpublished", description: "Descripción", accessMode: "informational", capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null };
const summary = Object.fromEntries(["type", "id", "title", "establishmentId", "establishmentName", "startsAt", "expectedEndAt", "cancelled", "publicationStatus"].map(key => [key, initial[key]]));
let client;
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function setup(failPublish = false) {
  let current = { ...initial }; const operations = [];
  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    if (url === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    if (url === "/api/v1/auth/csrf") return Response.json({ csrfToken: "a".repeat(43) });
    if (url.startsWith(`${base}?`)) return Response.json({ items: [summary], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    if (url === base && options.method === "POST") { operations.push("crear"); const data = JSON.parse(options.body); current = { ...initial, ...data, id: "3", availablePlaces: data.accessMode === "informational" ? null : data.capacity }; return Response.json(current, { status: 201 }); }
    if (url === `${base}/2` && options.method === "PATCH") { operations.push("datos"); current = { ...current, ...JSON.parse(options.body) }; return Response.json(current); }
    if (url === `${base}/2`) return Response.json(current);
    if (url.endsWith("/images")) return Response.json({ items: [] });
    if (url === `${base}/2/publish`) { operations.push("publicar"); if (failPublish) return Response.json({ status: 409 }, { status: 409 }); current = { ...current, publicationStatus: "published" }; return Response.json(current); }
    if (url === `${base}/2/cancel`) { operations.push("cancelar"); current = { ...current, cancelled: true }; return Response.json(current); }
    return Response.json({ status: 404 }, { status: 404 });
  }));
  client = new QueryClient(); const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/gestion/establecimientos/7/eventos"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return { operations, user: userEvent.setup() };
}
it("crea un evento en modal con estados iniciales protegidos y conserva la validación", async () => {
  const { user, operations } = setup();
  const opener = await screen.findByRole("button", { name: "Crear nuevo" }); await user.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Crear evento" });
  const save = within(dialog).getByRole("button", { name: "Guardar" });
  expect(save).toBeDisabled(); expect(within(dialog).getByLabelText("Publicado")).toBeDisabled();
  expect(within(dialog).getByLabelText("Cancelado")).toBeDisabled();
  expect(within(dialog).getByLabelText("Establecimiento de destino")).toBeDisabled();
  for (const label of ["Capacidad", "Coste en créditos", "Apertura de inscripción", "Cierre de inscripción", "Plazas disponibles"]) expect(within(dialog).queryByLabelText(label)).not.toBeInTheDocument();
  expect(within(dialog).queryByRole("button", { name: "Editar galería" })).not.toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText("Título"), { target: { value: "Nuevo evento" } });
  fireEvent.change(within(dialog).getByLabelText("Descripción"), { target: { value: "Texto" } });
  fireEvent.change(within(dialog).getByLabelText("Inicio"), { target: { value: "2030-06-02T12:00" } });
  fireEvent.change(within(dialog).getByLabelText("Fin previsto"), { target: { value: "2030-06-02T14:00" } });
  expect(save).toBeEnabled(); await user.click(save);
  await waitFor(() => expect(operations).toEqual(["crear"]));
  const request = vi.mocked(fetch).mock.calls.find(([url, options]) => url === base && options?.method === "POST");
  expect(JSON.parse(request[1].body)).toMatchObject({ title: "Nuevo evento", accessMode: "informational", capacity: null, startsAt: "2030-06-02T10:00:00Z" });
});
it("confirma antes de cerrar un alta con cambios y devuelve el foco", async () => {
  const { user } = setup(); const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const opener = await screen.findByRole("button", { name: "Crear nuevo" }); await user.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Crear evento" });
  await user.type(within(dialog).getByLabelText("Título"), "Borrador");
  await user.click(within(dialog).getByRole("button", { name: "Cerrar ventana" })); expect(dialog).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Cerrar ventana" }));
  expect(confirm).toHaveBeenCalledTimes(2); expect(screen.queryByRole("dialog", { name: "Crear evento" })).not.toBeInTheDocument(); expect(opener).toHaveFocus();
});
it("permite crear un evento reservable exclusivo para socios", async () => {
  const { user, operations } = setup(); await user.click(await screen.findByRole("button", { name: "Crear nuevo" }));
  const dialog = screen.getByRole("dialog", { name: "Crear evento" });
  await user.selectOptions(within(dialog).getByLabelText("Modalidad"), "registered_users");
  expect(within(dialog).getByLabelText("Establecimiento de destino")).toBeDisabled();
  expect(within(dialog).getByLabelText("Plazas disponibles")).toBeDisabled();
  await user.selectOptions(within(dialog).getByLabelText("Modalidad"), "informational");
  expect(within(dialog).queryByLabelText("Plazas disponibles")).not.toBeInTheDocument();
  await user.selectOptions(within(dialog).getByLabelText("Modalidad"), "registered_users");
  await user.click(within(dialog).getByLabelText("Exclusivo para socios"));
  for (const [label, value] of [["Título", "Exclusivo"], ["Descripción", "Texto"], ["Inicio", "2030-06-02T12:00"], ["Fin previsto", "2030-06-02T14:00"], ["Apertura de inscripción", "2030-06-01T10:00"], ["Cierre de inscripción", "2030-06-02T11:00"], ["Capacidad", "5"], ["Coste en créditos", "2"]]) fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  const save = within(dialog).getByRole("button", { name: "Guardar" }); await waitFor(() => expect(save).toBeEnabled()); await user.click(save);
  await waitFor(() => expect(operations).toEqual(["crear"]));
  const request = vi.mocked(fetch).mock.calls.find(([url, options]) => url === base && options?.method === "POST");
  expect(JSON.parse(request[1].body)).toMatchObject({ accessMode: "active_members", capacity: 5, creditCost: 2 });
  expect(JSON.parse(request[1].body)).not.toHaveProperty("availablePlaces");
  expect(JSON.parse(request[1].body)).not.toHaveProperty("establishmentId");
});
it("crea una salida en modal con ruta autorizada y estados iniciales protegidos", async () => {
  const baseRide = "/api/v1/establishments/7/organized-rides", writes = [];
  const route = { id: "31", name: "Ruta pública", shortDescription: null, fullDescription: null, geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, difficulty: "easy", routeType: "linear", offroadPercentage: null, hasGpx: false,
    points: [{ id: "1", sortOrder: 1, role: "departure", name: null, latitude: 40, longitude: -3, establishmentId: null }, { id: "2", sortOrder: 2, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null }] };
  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    if (url === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    if (url === "/api/v1/auth/csrf") return Response.json({ csrfToken: "a".repeat(43) });
    if (url.startsWith(`${baseRide}?`)) return Response.json({ items: [], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    if (url === baseRide && options.method === "POST") { const data = JSON.parse(options.body); writes.push(data); const fields = { ...data }; delete fields.routeId; return Response.json({ ...makeActivityDetail("ride"), ...fields, id: "3", route, publicationStatus: "unpublished", cancelled: false, availablePlaces: data.capacity }, { status: 201 }); }
    if (url === "/api/v1/routes") return Response.json({ items: [route] });
    if (url === `/api/v1/routes/${route.id}`) return Response.json(route);
    if (url === "/api/v1/establishments/7/routes" || url.endsWith("/images")) return Response.json({ items: [] });
    return Response.json({ status: 404 }, { status: 404 });
  }));
  client = new QueryClient(); const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/gestion/establecimientos/7/salidas"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: "Crear nuevo" }));
  const dialog = screen.getByRole("dialog", { name: "Crear salida" }), save = within(dialog).getByRole("button", { name: "Guardar" });
  expect(save).toBeDisabled(); expect(within(dialog).getByLabelText("Exclusivo para socios")).toBeChecked();
  expect(within(dialog).getByLabelText("Publicado")).toBeDisabled(); expect(within(dialog).getByLabelText("Cancelado")).toBeDisabled();
  expect(within(dialog).getByLabelText("Establecimiento de destino")).toBeDisabled(); expect(within(dialog).getByLabelText("Plazas disponibles")).toBeDisabled();
  for (const [label, value] of [["Título", "Nueva salida"], ["Punto de encuentro", "Plaza"], ["Inicio", "2030-06-02T12:00"], ["Fin previsto", "2030-06-02T14:00"], ["Apertura de inscripción", "2030-06-01T10:00"], ["Cierre de inscripción", "2030-06-02T11:00"], ["Capacidad", "5"], ["Coste en créditos", "2"]]) fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  await user.selectOptions(await within(dialog).findByLabelText("Ruta asociada"), route.id);
  expect(await within(dialog).findByText("Recorrido completo.")).toBeVisible();
  expect(within(dialog).getByRole("heading", { name: "Ruta: Ruta pública" })).toBeVisible();
  expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
  await waitFor(() => expect(save).toBeEnabled()); await user.click(save);
  await waitFor(() => expect(writes).toHaveLength(1)); expect(writes[0]).toMatchObject({ title: "Nueva salida", routeId: route.id, startsAt: "2030-06-02T10:00:00Z" });
  expect(writes[0]).not.toHaveProperty("establishmentId"); expect(writes[0]).not.toHaveProperty("availablePlaces");
});
it("mantiene el borrador al abrir la galería y confirma la cancelación al final", async () => {
  const { operations, user } = setup(); vi.spyOn(window, "confirm").mockReturnValue(true);
  await user.click(await screen.findByRole("button", { name: /^Ver evento Evento,/u }));
  const dialog = await screen.findByRole("dialog", { name: "Editar evento" });
  expect(within(dialog).getByLabelText("Inicio")).toHaveAttribute("type", "datetime-local");
  expect(within(dialog).queryByText("Las reservas confirmadas protegen algunas condiciones del evento.")).not.toBeInTheDocument();
  const save = within(dialog).getByRole("button", { name: "Guardar" }); expect(save).toBeDisabled();
  const title = within(dialog).getByLabelText("Título"); await user.clear(title); expect(save).toBeDisabled(); await user.type(title, "Nuevo");
  await user.click(within(dialog).getByRole("button", { name: "Editar galería" }));
  await user.click(within(screen.getByRole("dialog", { name: "Editar galería" })).getByRole("button", { name: "Cerrar ventana" }));
  expect(title).toHaveValue("Nuevo");
  await user.click(within(dialog).getByLabelText("Publicado")); await user.click(within(dialog).getByLabelText("Cancelado"));
  await user.click(save); await waitFor(() => expect(operations).toEqual(["datos", "publicar", "cancelar"]));
});
it("abre la salida editable y conserva la exclusividad obligatoria", async () => {
  const ride = { ...makeActivityDetail("ride"), publicationStatus: "unpublished" }, baseRide = "/api/v1/establishments/7/organized-rides";
  ride.route.points = [{ id: "1", sortOrder: 10, role: "departure", name: "Plaza", latitude: 40.12345, longitude: -3.12345, establishmentId: "7" }, { id: "2", sortOrder: 20, role: "arrival", name: "Meta", latitude: 41, longitude: -4, establishmentId: null }];
  vi.stubGlobal("fetch", vi.fn(async url => {
    if (url === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    if (url.startsWith(`${baseRide}?`)) return Response.json({ items: [{ ...activitySummary(ride), publicationStatus: ride.publicationStatus }], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    if (url === `${baseRide}/${ride.id}`) return Response.json(ride);
    if (url === "/api/v1/routes" || url === "/api/v1/establishments/7/routes" || url.endsWith("/images")) return Response.json({ items: [] });
    return Response.json({ status: 404 }, { status: 404 });
  }));
  client = new QueryClient(); const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/gestion/establecimientos/7/salidas"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: /^Ver salida Salida,/u }));
  const dialog = await screen.findByRole("dialog", { name: "Editar salida" });
  expect(within(dialog).getByLabelText("Inicio")).toHaveAttribute("type", "datetime-local");
  expect(within(dialog).getByLabelText("Título")).toHaveValue("Salida");
  expect(within(dialog).getByLabelText("Exclusivo para socios")).toBeChecked();
  expect(within(dialog).getByLabelText("Exclusivo para socios")).toBeDisabled();
  const points = within(dialog).getByRole("list"), rows = within(points).getAllByRole("listitem");
  expect(rows[0]).toHaveTextContent("01"); expect(rows[0]).toHaveTextContent("Salida"); expect(rows[0]).toHaveTextContent("Plaza");
  expect(rows[0]).toHaveTextContent("40.12345, -3.12345"); expect(within(rows[0]).queryByRole("link", { name: "Ver establecimiento" })).not.toBeInTheDocument();
  expect(rows[1]).toHaveTextContent("02"); expect(rows[1]).toHaveTextContent("Llegada");
  expect(within(dialog).queryByText("Las reservas confirmadas protegen algunas condiciones de la salida.")).not.toBeInTheDocument();
  const save = within(dialog).getByRole("button", { name: "Guardar" }); expect(save).toBeDisabled();
  await user.type(within(dialog).getByLabelText("Título"), " nueva"); expect(save).toBeEnabled();
});
it("informa del fallo parcial y no envía la cancelación", async () => {
  const { operations, user } = setup(true); vi.spyOn(window, "confirm").mockReturnValue(true);
  await user.click(await screen.findByRole("button", { name: /^Ver evento Evento,/u }));
  const dialog = await screen.findByRole("dialog", { name: "Editar evento" });
  await user.clear(within(dialog).getByLabelText("Título")); await user.type(within(dialog).getByLabelText("Título"), "Nuevo");
  await user.click(within(dialog).getByLabelText("Publicado")); await user.click(within(dialog).getByLabelText("Cancelado"));
  await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Se completaron: datos");
  expect(operations).toEqual(["datos", "publicar"]); expect(within(dialog).getByRole("button", { name: "Guardar" })).toBeDisabled();
});
