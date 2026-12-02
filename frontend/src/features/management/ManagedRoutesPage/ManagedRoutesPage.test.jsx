import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { anonymousSession, replaceSession } from "../../auth/session.js";

const actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const base = "/api/v1/establishments/7/routes", token = "a".repeat(43);
const route = { id: "9007199254740993", name: "Ruta de prueba", difficulty: "easy", routeType: "linear", shortDescription: null,
  geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, offroadPercentage: null, hasGpx: false,
  publicationStatus: "unpublished", originEstablishmentId: "7", responsibleEstablishmentId: null };
const detail = { ...route, fullDescription: null, points: [{ id: "11", sortOrder: 1, role: "departure", name: "Inicio", latitude: 40, longitude: -3, establishmentId: null }, { id: "12", sortOrder: 2, role: "arrival", name: "Final", latitude: 40, longitude: -3, establishmentId: null }] };
const problem = status => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); window.history.replaceState(null, "", "/gestion/establecimientos/7/rutas"); });
afterEach(() => { client.clear(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
function setup(handler, sessionActor = actor, entries = ["/gestion/establecimientos/7/rutas"]) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: sessionActor });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const result = await handler?.(path, options); if (result) return result;
    if (path === base) return Response.json({ items: [route] });
    if (path === `${base}/${route.id}`) return Response.json(detail);
    if (path.endsWith("/images")) return Response.json({ items: [] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: entries });
  fetch.router = router;
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return fetch;
}
async function fillForm() {
  await user.click(await screen.findByRole("button", { name: "Crear nuevo" }));
  await user.type(await screen.findByLabelText("Nombre"), "Ruta nueva");
  await user.selectOptions(screen.getByLabelText("Dificultad"), "easy");
  await user.selectOptions(screen.getByLabelText("Tipo de recorrido"), "linear");
}

it("filtra el listado completo y conserva las responsabilidades y el orden", async () => {
  const local = { ...route, id: "1", name: "Alhambra", responsibleEstablishmentId: "7" };
  const transferred = { ...route, id: "2", name: "Sierra", publicationStatus: "published" };
  setup(path => path === base ? Response.json({ items: [local, transferred] }) : undefined);
  const first = await screen.findByRole("button", { name: "Ver ruta Alhambra" });
  expect(first).toHaveTextContent("Gestión local");
  expect(screen.getByRole("button", { name: "Ver ruta Sierra" })).toHaveTextContent("Gestión central");
  await user.type(screen.getByLabelText("Buscar por nombre"), "sierra");
  expect(screen.queryByRole("button", { name: "Ver ruta Alhambra" })).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText("Estado"), "unpublished");
  expect(screen.getByText("No hay resultados para estos filtros.")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Estado"), "published");
  expect(screen.getByRole("button", { name: "Ver ruta Sierra" })).toBeVisible();
});

it("confirma antes de cerrar un borrador de creación", async () => {
  setup(); await fillForm();
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
  expect(screen.getByRole("dialog", { name: "Crear ruta" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
  expect(screen.queryByRole("dialog", { name: "Crear ruta" })).not.toBeInTheDocument();
  confirm.mockRestore();
});

it("presenta los campos de creación en el orden acordado y con descripciones multilínea", async () => {
  setup();
  await user.click(await screen.findByRole("button", { name: "Crear nuevo" }));
  const dialog = screen.getByRole("dialog", { name: "Crear ruta" });
  const fields = within(dialog).getAllByRole("textbox");
  expect(fields.map(field => field.id)).toEqual(["route-name", "route-geographicArea", "route-approximateDistanceKm", "route-estimatedDurationMinutes", "route-offroadPercentage", "route-shortDescription", "route-fullDescription"]);
  expect(within(dialog).getByLabelText("Descripción breve").tagName).toBe("TEXTAREA");
  expect(within(dialog).getByLabelText("Descripción completa").tagName).toBe("TEXTAREA");
  expect(within(dialog).queryByText(/El recorrido se incorporará posteriormente/u)).not.toBeInTheDocument();
});

it("muestra rutas transferidas y detalle con puntos", async () => {
  setup(path => path === `${base}/${route.id}` ? Response.json({ ...detail, points: detail.points.map((point, index) => index === 0 ? { ...point, establishmentId: "7" } : point) }) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  expect(await screen.findByText("Administración central")).toBeVisible();
  const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
  expect(nav.getAllByRole("link")).toHaveLength(8);
  expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", "/gestion/establecimientos/7/rutas");
  expect(nav.getByRole("link", { name: "Reservas y participantes" })).toHaveAttribute("href", "/gestion/establecimientos/7/reservas");
  expect(nav.getByRole("link", { name: "Créditos promocionales" })).toHaveAttribute("href", "/gestion/establecimientos/7/creditos");
  await user.click(screen.getByRole("button", { name: "Ver recorrido" }));
  const itinerary = within(screen.getByRole("dialog", { name: "Ver recorrido" }));
  expect(itinerary.getByRole("heading", { name: "Inicio" })).toBeVisible();
  expect(itinerary.getByText("01")).toBeVisible();
  expect(itinerary.getByText("Salida")).toBeVisible();
  expect(itinerary.getAllByText("40.00000, -3.00000")).toHaveLength(2);
  expect(itinerary.queryByRole("link", { name: "Ver establecimiento" })).not.toBeInTheDocument();
  expect(itinerary.queryByRole("button", { name: /Editar/u })).not.toBeInTheDocument();
});

it("permite permanecer o descartar conservando el destino de navegación", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  const fetch = setup(path => path === base ? Response.json({ items: [local] }) : path === `${base}/${route.id}` ? Response.json(localDetail) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const name = screen.getByLabelText("Nombre", { selector: "#edit-route-name" }); await user.type(name, " modificada");
  await user.click(screen.getByRole("link", { name: "Información", exact: true }));
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Seguir editando" }));
  expect(name).toHaveValue("Ruta de prueba modificada");
  await user.click(screen.getByRole("link", { name: "Información", exact: true }));
  await user.click(screen.getByRole("button", { name: "Descartar y salir" }));
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/7/informacion"));
});

it("bloquea atrás y después permite avanzar hacia el destino original", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  const fetch = setup(path => path === base ? Response.json({ items: [local] }) : path === `${base}/${route.id}` ? Response.json(localDetail) : undefined,
    actor, ["/", "/gestion/establecimientos/7/rutas"]);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.type(screen.getByLabelText("Nombre", { selector: "#edit-route-name" }), " editada");
  await act(async () => { await fetch.router.navigate(-1); });
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Descartar y salir" }));
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/"));
  await screen.findByRole("heading", { name: /Ride/u, level: 1 });
  await act(async () => { await fetch.router.navigate(1); });
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/7/rutas"));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

it("advierte al salir del documento y limpia el borrador al perder la sesión", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  setup(path => path === base ? Response.json({ items: [local] }) : path === `${base}/${route.id}` ? Response.json(localDetail) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.type(screen.getByLabelText("Nombre", { selector: "#edit-route-name" }), " pendiente");
  const event = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  await act(async () => { await replaceSession(client, anonymousSession); });
  await waitFor(() => expect(screen.queryByDisplayValue("Ruta de prueba pendiente")).not.toBeInTheDocument());
  const after = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(after);
  expect(after.defaultPrevented).toBe(false);
});

it("crea una ruta usando CSRF y muestra el detalle", async () => {
  const created = { ...detail, name: "Ruta nueva", responsibleEstablishmentId: "7" };
  const fetch = setup((path, options) => path === base && options.method === "POST" ? Response.json(created, { status: 201 }) : undefined);
  await fillForm(); await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText("Ruta creada.")).toBeVisible();
  const call = fetch.mock.calls.find(([path, options]) => path === base && options.method === "POST");
  expect(call[1].headers["X-CSRF-Token"]).toBe(token);
  expect(JSON.parse(call[1].body)).toMatchObject({ name: "Ruta nueva", difficulty: "easy", routeType: "linear", geographicArea: null });
  expect(JSON.parse(call[1].body)).not.toHaveProperty("points");
});

it("no repite un resultado incierto y permite consultar el listado", async () => {
  const fetch = setup((path, options) => path === base && options.method === "POST" ? problem(503) : undefined);
  await fillForm(); await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar");
  await user.click(screen.getByRole("button", { name: "Consultar listado" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled());
  expect(fetch.mock.calls.filter(([path, options]) => path === base && options.method === "POST")).toHaveLength(1);
});

it("deniega otro establecimiento sin consultar rutas", async () => {
  const fetch = setup(undefined, { ...actor, managedEstablishmentId: "6" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(fetch.mock.calls.some(([path]) => path === base)).toBe(false);
});

it("permite al administrador consultar sin ofrecer creación", async () => {
  setup(undefined, { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null });
  expect(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" })).toBeVisible();
  const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
  expect(nav.getAllByRole("link")).toHaveLength(8);
  expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", "/gestion/establecimientos/7/rutas");
  expect(screen.queryByRole("button", { name: "Crear nuevo" })).not.toBeInTheDocument();
});

it("presenta el catálogo vacío y permite recuperar un error", async () => {
  let failing = true;
  setup(path => path === base ? failing ? problem(503) : Response.json({ items: [] }) : undefined);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar las rutas");
  failing = false; await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("No hay rutas para este establecimiento.")).toBeVisible();
});

it("rechaza datos inválidos y presenta un 422 sin exponer detalles privados", async () => {
  const fetch = setup((path, options) => path === base && options.method === "POST" ? problem(422) : undefined);
  await fillForm(); await user.type(screen.getByLabelText("Distancia aproximada (km)"), "1.234");
  expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  expect(fetch.mock.calls.filter(([path, options]) => path === base && options.method === "POST")).toHaveLength(0);
  await user.clear(screen.getByLabelText("Distancia aproximada (km)"));
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Los datos no son válidos");
});

it("el cambio de sesión elimina los datos privados", async () => {
  setup(); expect(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" })).toBeVisible();
  await act(async () => { await replaceSession(client, anonymousSession); });
  await waitFor(() => expect(screen.queryByText("Ruta de prueba")).not.toBeInTheDocument());
});

it("gestiona detalle no encontrado sin revelar contenido ajeno", async () => {
  setup(path => path === `${base}/${route.id}` ? problem(404) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("La ruta no está disponible");
});

it("edita parcialmente una ruta local y usa CSRF", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7", shortDescription: "Anterior" };
  const fetch = setup((path, options) => {
    if (path === base && options.method === "PATCH") return problem(404);
    if (path === `${base}/${route.id}` && options.method === "PATCH") return Response.json({ ...localDetail, shortDescription: null });
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json(localDetail);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const description = screen.getByLabelText("Descripción breve", { selector: "#edit-route-shortDescription" });
  expect(description).toHaveValue("Anterior"); await user.clear(description);
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(fetch.mock.calls.some(([path, options]) => path === `${base}/${route.id}` && options.method === "PATCH")).toBe(true));
  const [, options] = fetch.mock.calls.find(([path, config]) => path === `${base}/${route.id}` && config.method === "PATCH");
  expect(JSON.parse(options.body)).toEqual({ shortDescription: null }); expect(options.headers["X-CSRF-Token"]).toBe(token);
});

it("asocia un error 422 al campo de edición sin revelar detalles del servidor", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  setup((path, options) => {
    if (path === `${base}/${route.id}` && options.method === "PATCH") return Response.json({ status: 422, errors: [{ source: "body", field: "/name", detail: "privado" }] }, { status: 422, headers: { "Content-Type": "application/problem+json" } });
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json(localDetail);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const input = screen.getByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.clear(input); await user.type(input, "Cambio"); await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText("Revisa este campo.")).toBeVisible();
  expect(input).toHaveAttribute("aria-invalid", "true"); expect(screen.queryByText("privado")).not.toBeInTheDocument();
});

it("no duplica PATCH inciertos y permite comparar con lo persistido", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  let resolvePatch;
  const fetch = setup((path, options) => {
    if (path === `${base}/${route.id}` && options.method === "PATCH") return new Promise(resolve => { resolvePatch = resolve; });
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json(localDetail);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const input = screen.getByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.clear(input); await user.type(input, "Borrador");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("button", { name: "Guardando…" })).toBeDisabled();
  await act(async () => resolvePatch(problem(503)));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar");
  await user.click(screen.getByRole("button", { name: "Consultar detalle" }));
  expect(await screen.findByText("Valores persistidos")).toBeVisible();
  expect(input).toHaveValue("Borrador");
  expect(fetch.mock.calls.filter(([path, options]) => path === `${base}/${route.id}` && options.method === "PATCH")).toHaveLength(1);
});

const editableFields = ["name", "difficulty", "routeType", "shortDescription", "fullDescription", "geographicArea", "approximateDistanceKm", "estimatedDurationMinutes", "offroadPercentage"];
async function openEditor(handler) {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  const fetch = setup((path, options) => {
    if (path === `${base}/${route.id}` && options.method === "PATCH") return handler();
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json(localDetail);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const input = screen.getByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.clear(input); await user.type(input, "Cambiado");
  return fetch;
}
it.each(editableFields)("asocia 422 de %s a su control", async field => {
  await openEditor(() => Response.json({ status: 422, errors: [{ source: "body", field: "/" + field, detail: "secreto" }] },
    { status: 422, headers: { "Content-Type": "application/problem+json" } }));
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  const control = document.getElementById(field === "routeType" ? "edit-route-routeType" : field === "difficulty" ? "edit-route-difficulty" : `edit-route-${field}`);
  await waitFor(() => expect(control).toHaveAttribute("aria-invalid", "true"));
  expect(document.getElementById(control.getAttribute("aria-describedby"))).toHaveTextContent("Revisa este campo.");
  expect(screen.queryByText("secreto")).not.toBeInTheDocument();
});
it.each([[404, "La ruta ya no está disponible"], [409, "protegidas por reservas"], [422, "Los datos no son válidos"]])("muestra el resultado HTTP %s", async (status, message) => {
  await openEditor(() => problem(status)); await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});
it("impide dos envíos antes del siguiente render", async () => {
  let resolvePatch; const fetch = await openEditor(() => new Promise(resolve => { resolvePatch = resolve; }));
  const form = document.getElementById("managed-route-general-form");
  act(() => { fireEvent.submit(form); fireEvent.submit(form); });
  await waitFor(() => expect(fetch.mock.calls.filter(([path, options]) => path === `${base}/${route.id}` && options.method === "PATCH")).toHaveLength(1));
  await act(async () => resolvePatch(problem(409)));
  expect(await screen.findByRole("alert")).toHaveTextContent("protegidas por reservas");
  expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
});

it.each([401, 403])("retira datos privados al recibir %s durante la edición", async status => {
  const fetch = await openEditor(() => problem(status));
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(screen.queryByDisplayValue("Cambiado")).not.toBeInTheDocument());
  if (status === 403) expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  else expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  expect(fetch.mock.calls.filter(([path, options]) => path === `${base}/${route.id}` && options.method === "PATCH")).toHaveLength(1);
});
it.each(["Conservar borrador", "Descartar borrador"])("la recuperación incierta permite %s", async choice => {
  const fetch = await openEditor(() => Promise.reject(new TypeError("red")));
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar");
  await user.click(screen.getByRole("button", { name: "Consultar detalle" }));
  const persisted = await screen.findByRole("heading", { name: "Valores persistidos" });
  expect(within(persisted.parentElement).getByText("Ruta de prueba")).toBeVisible();
  expect(screen.getByDisplayValue("Cambiado")).toBeVisible();
  await user.click(screen.getByRole("button", { name: choice }));
  if (choice === "Conservar borrador") expect(screen.getByDisplayValue("Cambiado")).toBeEnabled();
  else expect(screen.queryByDisplayValue("Cambiado")).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([path, options]) => path === `${base}/${route.id}` && options.method === "PATCH")).toHaveLength(1);
});

it("protege el borrador de puntos junto al de datos generales", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  setup(path => path === base ? Response.json({ items: [local] }) : path === `${base}/${route.id}` ? Response.json(localDetail) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.type(screen.getByLabelText("Nombre", { selector: "#edit-route-name" }), " cambio");
  await user.click(screen.getByRole("button", { name: "Editar recorrido" }));
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  await user.click(within(screen.getByRole("dialog", { name: "Editar recorrido" })).getByRole("button", { name: "Cerrar ventana" }));
  await user.click(screen.getByRole("link", { name: "Información", exact: true }));
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  expect(screen.getByDisplayValue("Ruta de prueba cambio")).toBeVisible();
  confirm.mockRestore();
});

it("conserva el borrador general al guardar puntos y cerrar el modal secundario", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, original = { ...detail, responsibleEstablishmentId: "7" };
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") return Response.json({ items: [{ ...detail.points[0], latitude: 42 }, detail.points[1]] });
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json(original);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  const name = await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.clear(name); await user.type(name, "Borrador pendiente");
  await user.click(screen.getByRole("button", { name: "Editar recorrido" }));
  const dialog = await screen.findByRole("dialog", { name: "Editar recorrido" });
  const latitude = within(dialog).getByLabelText("Latitud del punto 1"); await user.clear(latitude); await user.type(latitude, "42");
  await user.click(pointSave());
  expect(await screen.findByText("Recorrido guardado.")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Cerrar ventana" }));
  expect(name).toHaveValue("Borrador pendiente");
  expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
});

it("los cambios de puntos bloquean la navegación sin modificar datos generales", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  setup(path => path === base ? Response.json({ items: [local] }) : path === `${base}/${route.id}` ? Response.json(localDetail) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  await user.click(screen.getByRole("link", { name: "Información", exact: true }));
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Seguir editando" }));
  expect(pointRow(3)).toBeVisible();
});

it("no ofrece edición de puntos a administración en contexto local", async () => {
  setup(undefined, { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  expect(await screen.findByText("Administración central")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Editar recorrido" })).not.toBeInTheDocument();
});

const pointRow = index => within(screen.getByRole("dialog", { name: "Editar recorrido" })).getAllByRole("row")[index];
const pointSave = () => within(screen.getByRole("dialog", { name: "Editar recorrido" })).getByRole("button", { name: "Guardar" });
async function openPoints(handler) {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") return handler(path, options);
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json(localDetail);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  return fetch;
}
it("guarda el conjunto completo con CSRF y recibe el identificador nuevo", async () => {
  const created = { id: "9223372036854775806", sortOrder: 3, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null };
  const fetch = await openPoints(() => Response.json({ items: [detail.points[0], { ...detail.points[1], role: "intermediate" }, created] }));
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  const group = pointRow(3);
  await user.type(within(group).getByLabelText(/Latitud del punto/u), "41"); await user.type(within(group).getByLabelText(/Longitud del punto/u), "-4");
  await user.click(pointSave());
  expect(await screen.findByText("Recorrido guardado.")).toBeVisible();
  const [, options] = fetch.mock.calls.find(([path, config]) => path === `/api/v1/routes/${route.id}/points` && config.method === "PUT");
  const sent = JSON.parse(options.body); expect(Object.keys(sent)).toEqual(["points"]);
  expect(sent.points[0].id).toBe("11"); expect(sent.points[2]).not.toHaveProperty("id"); expect(sent.points[2]).not.toHaveProperty("key");
  expect(options.headers["X-CSRF-Token"]).toBe(token);
  expect(client.getQueryData(["private", "managed-routes", actor.id, "7", route.id]).points[2].id).toBe("9223372036854775806");
});
it("rechaza errores 422 de un punto con asociación al campo", async () => {
  await openPoints(() => Response.json({ status: 422, errors: [{ source: "body", field: "/points/0/latitude", detail: "secreto" }] }, { status: 422, headers: { "Content-Type": "application/problem+json" } }));
  const group = pointRow(1);
  const latitude = within(group).getByLabelText(/Latitud del punto/u); await user.clear(latitude); await user.type(latitude, "42");
  await user.click(pointSave());
  await waitFor(() => expect(latitude).toHaveAttribute("aria-invalid", "true"));
  expect(document.getElementById(latitude.getAttribute("aria-describedby"))).toHaveTextContent("Revisa este campo.");
  expect(screen.queryByText("secreto")).not.toBeInTheDocument();
});
it("no reenvía un PUT incierto y permite adoptar el recorrido persistido", async () => {
  const fetch = await openPoints(() => Promise.reject(new TypeError("red")));
  const latitude = within(pointRow(1)).getByLabelText("Latitud del punto 1");
  await user.clear(latitude); await user.type(latitude, "42"); await user.click(pointSave());
  expect(await screen.findByText(/No se ha podido confirmar el guardado/u)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Consultar recorrido persistido" }));
  expect(await screen.findByRole("heading", { name: "Recorrido persistido" })).toBeVisible();
  expect(latitude).toHaveValue("42");
  await user.click(screen.getByRole("button", { name: "Descartar borrador y adoptar recorrido" }));
  expect(within(pointRow(1)).getByLabelText("Latitud del punto 1")).toHaveValue("40");
  expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toHaveLength(1);
});

it("no envía recorridos sin cambios y explica los conflictos por reservas", async () => {
  const fetch = await openPoints(() => problem(409));
  expect(pointSave()).toBeDisabled();
  expect(fetch.mock.calls.some(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toBe(false);
  const latitude = within(pointRow(1)).getByLabelText("Latitud del punto 1");
  await user.clear(latitude); await user.type(latitude, "42"); await user.click(pointSave());
  expect(await screen.findByText(/protegido por reservas confirmadas/u)).toBeVisible();
  expect(latitude).toHaveValue("42");
});
it("ignora envíos simultáneos del recorrido", async () => {
  let resolvePut; const fetch = await openPoints(() => new Promise(resolve => { resolvePut = resolve; }));
  const latitude = within(pointRow(1)).getByLabelText("Latitud del punto 1");
  await user.clear(latitude); await user.type(latitude, "42");
  const button = pointSave();
  act(() => { fireEvent.click(button); fireEvent.click(button); });
  await waitFor(() => expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toHaveLength(1));
  await act(async () => resolvePut(problem(409)));
  expect(await screen.findByText(/protegido por reservas confirmadas/u)).toBeVisible();
});

it("recupera el ID real cuando la respuesta perdida coincide inequívocamente", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, initial = { ...detail, responsibleEstablishmentId: "7" };
  const persistedPoint = { id: "123", sortOrder: 3, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null };
  let committed = false;
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") { committed = true; return problem(503); }
    if (path === base) return Response.json({ items: [local] });
    if (path === `${base}/${route.id}`) return Response.json({ ...initial, points: committed ? [initial.points[0], { ...initial.points[1], role: "intermediate" }, persistedPoint] : initial.points });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  const group = pointRow(3);
  await user.type(within(group).getByLabelText(/Latitud del punto/u), "41"); await user.type(within(group).getByLabelText(/Longitud del punto/u), "-4");
  await user.click(pointSave());
  await user.click(await screen.findByRole("button", { name: "Consultar recorrido persistido" }));
  expect(await screen.findByText(/se han recuperado sus identificadores/u)).toBeVisible();
  expect(pointRow(3)).toBeVisible();
  expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toHaveLength(1);
});

it.each([401, 403, 404])("gestiona el error %s del guardado de puntos", async status => {
  await openPoints(() => problem(status));
  const latitude = within(pointRow(1)).getByLabelText("Latitud del punto 1");
  await user.clear(latitude); await user.type(latitude, "42"); await user.click(pointSave());
  if (status === 404) expect(await screen.findByText("La ruta no está disponible.")).toBeVisible();
  else await waitFor(() => expect(screen.queryByDisplayValue("42")).not.toBeInTheDocument());
});

it("mantiene ambos borradores al guardar puntos y después datos generales", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, original = { ...detail, responsibleEstablishmentId: "7" };
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") return Response.json({ items: [{ ...detail.points[0], latitude: 42 }, detail.points[1]] });
    if (path === `${base}/${route.id}` && options.method === "PATCH") return Response.json({ ...original, name: "Nombre guardado", points: [{ ...detail.points[0], latitude: 42 }, detail.points[1]] });
    if (path === base) return Response.json({ items: [local] }); if (path === `${base}/${route.id}`) return Response.json(original);
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const name = screen.getByLabelText("Nombre", { selector: "#edit-route-name" }); await user.clear(name); await user.type(name, "Nombre guardado");
  await user.click(screen.getByRole("button", { name: "Editar recorrido" }));
  const lat = within(pointRow(1)).getByLabelText("Latitud del punto 1"); await user.clear(lat); await user.type(lat, "42");
  await user.click(pointSave());
  expect(await screen.findByText("Recorrido guardado.")).toBeVisible(); expect(name).toHaveValue("Nombre guardado");
  await user.click(screen.getByRole("link", { name: "Información", exact: true })); expect(await screen.findByRole("alertdialog")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Seguir editando" }));
  const lat2 = within(pointRow(1)).getByLabelText("Latitud del punto 1"); await user.clear(lat2); await user.type(lat2, "43");
  await user.click(document.querySelector('button[form="managed-route-general-form"]'));
  expect(await screen.findByText("Cambios guardados.")).toBeVisible(); expect(lat2).toHaveValue("43");
  await user.click(screen.getByRole("link", { name: "Información", exact: true })); expect(await screen.findByRole("alertdialog")).toBeVisible();
  expect(fetch.mock.calls.some(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toBe(true);
});
it("no asigna IDs ante recuperación ambigua y exige adoptar el estado", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, original = { ...detail, responsibleEstablishmentId: "7" };
  const persisted = [detail.points[0], { ...detail.points[1], role: "intermediate" }, { id: "201", sortOrder: 3, role: "intermediate", name: null, latitude: 41, longitude: -4, establishmentId: null },
    { id: "202", sortOrder: 4, role: "intermediate", name: null, latitude: 41, longitude: -4, establishmentId: null },
    { id: "203", sortOrder: 5, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null }];
  let committed = false;
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") { committed = true; return problem(503); }
    if (path === base) return Response.json({ items: [local] }); if (path === `${base}/${route.id}`) return Response.json({ ...original, points: committed ? persisted : original.points });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  for (const index of [3,4,5]) { await user.click(screen.getByRole("button", { name: "Añadir punto" }));
    const group = pointRow(index); await user.type(within(group).getByLabelText(/Latitud del punto/u), "41"); await user.type(within(group).getByLabelText(/Longitud del punto/u), "-4"); }
  await user.click(pointSave());
  await user.click(await screen.findByRole("button", { name: "Consultar recorrido persistido" }));
  expect(await screen.findByRole("heading", { name: "Recorrido persistido" })).toBeVisible();
  expect(pointRow(3)).toBeVisible();
  expect(pointSave()).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Descartar borrador y adoptar recorrido" }));
  expect(pointRow(3)).toBeVisible();
  expect(pointSave()).toBeDisabled();
  expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toHaveLength(1);
});

it("un conflicto de puntos conserva el borrador de datos generales", async () => {
  const local = { ...route, responsibleEstablishmentId: "7" }, localDetail = { ...detail, responsibleEstablishmentId: "7" };
  setup((path, options) => { if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") return problem(409);
    if (path === base) return Response.json({ items: [local] }); if (path === `${base}/${route.id}`) return Response.json(localDetail); });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  const name = screen.getByLabelText("Nombre", { selector: "#edit-route-name" }); await user.type(name, " pendiente");
  await user.click(screen.getByRole("button", { name: "Editar recorrido" }));
  const latitude = within(pointRow(1)).getByLabelText("Latitud del punto 1"); await user.clear(latitude); await user.type(latitude, "42");
  await user.click(pointSave());
  expect(await screen.findByText(/protegido por reservas confirmadas/u)).toBeVisible();
  expect(name).toHaveValue("Ruta de prueba pendiente"); expect(latitude).toHaveValue("42");
});
