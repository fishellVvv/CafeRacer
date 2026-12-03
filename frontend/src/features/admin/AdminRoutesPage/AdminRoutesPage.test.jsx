import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { anonymousSession, replaceSession } from "../../auth/session.js";

const actor = { id: "8", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const route = { id: "9007199254740993", name: "Ruta central", difficulty: "easy", routeType: "linear", shortDescription: null,
  geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, offroadPercentage: null, hasGpx: false,
  publicationStatus: "unpublished", originEstablishmentId: null, responsibleEstablishmentId: null };
const local = { ...route, id: "2", name: "Ruta local", originEstablishmentId: "7", responsibleEstablishmentId: "7" };
const venue = { id: "7", tradeName: "CafeRacer Granada", address: "Granada", active: true };
const coordinates = { id: venue.id, tradeName: venue.tradeName, address: venue.address, description: null, latitude: 40.1, longitude: -3.2, services: [] };
const otherVenue = { id: "8", tradeName: "CafeRacer histórico", address: "Sevilla", active: false };
const detail = { ...route, fullDescription: null, points: [] }, token = "a".repeat(43);
const problem = status => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });
function setup(handler, user = actor) {
  client = new QueryClient();
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const response = await handler?.(path, options); if (response) return response;
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [venue, otherVenue] });
    if (path === "/api/v1/establishments") return Response.json({ items: [coordinates] });
    if (path === "/api/v1/admin/routes") return Response.json({ items: [local, route] });
    if (path === `/api/v1/admin/routes/${route.id}`) return Response.json(detail);
    if (path === "/api/v1/admin/routes/2") return Response.json({ ...local, fullDescription: null, points: [] });
    if (path.endsWith("/images")) return Response.json({ items: [] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/admin/rutas"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return fetch;
}

const pointsEditor = () => within(screen.getByRole("dialog", { name: "Editar recorrido" }));
const pointField = (label, index = 1) => pointsEditor().getByLabelText(`${label} del punto ${index}`);
const savePoints = user => user.click(pointsEditor().getByRole("button", { name: "Guardar", exact: true }));

it("consulta rutas locales y centrales con su detalle", async () => {
  const user = userEvent.setup(); setup();
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta local" }));
  const localDialog = within(await screen.findByRole("dialog", { name: "Ruta local" }));
  await waitFor(() => expect(localDialog.getAllByText(venue.tradeName)).toHaveLength(2));
  await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
  await user.click(screen.getByRole("button", { name: "Ver ruta Ruta central" }));
  const centralDialog = within(await screen.findByRole("dialog", { name: "Ruta central" }));
  await waitFor(() => expect(centralDialog.getAllByText("Administración central")).toHaveLength(2));
  expect(centralDialog.queryByRole("button", { name: "Ver recorrido" })).not.toBeInTheDocument();
  await user.click(centralDialog.getByRole("button", { name: "Editar recorrido" }));
  expect(pointsEditor().getByRole("table")).toBeVisible();
  await user.click(pointsEditor().getByRole("button", { name: "Cerrar ventana" }));
  expect(centralDialog.getByRole("button", { name: "Editar recorrido" })).toHaveFocus();
});

it("crea una ruta central con CSRF y abre su detalle", async () => {
  const user = userEvent.setup(); const fetch = setup((path, options) => path === "/api/v1/admin/routes" && options.method === "POST" ? Response.json(detail, { status: 201 }) : undefined);
  await user.click(await screen.findByRole("button", { name: "Crear ruta" }));
  await user.type(await screen.findByLabelText("Nombre"), "Ruta central");
  await user.selectOptions(screen.getByLabelText("Dificultad"), "easy"); await user.selectOptions(screen.getByLabelText("Tipo de recorrido"), "linear");
  await user.click(screen.getByRole("button", { name: "Guardar", exact: true })); expect(await screen.findByText("Ruta creada.")).toBeVisible();
  const [, options] = fetch.mock.calls.find(([path, config]) => path === "/api/v1/admin/routes" && config.method === "POST");
  expect(options.headers["X-CSRF-Token"]).toBe(token); expect(JSON.parse(options.body)).not.toHaveProperty("originEstablishmentId");
});

it("deniega gestores sin consultar el listado", async () => {
  const fetch = setup(undefined, { ...actor, administrativeRole: "establishment_manager", managedEstablishmentId: "7" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(fetch.mock.calls.some(([path]) => path === "/api/v1/admin/routes")).toBe(false);
});

it("no repite creaciones inciertas y permite consultar", async () => {
  const user = userEvent.setup(); const fetch = setup((path, options) => path === "/api/v1/admin/routes" && options.method === "POST" ? problem(503) : undefined);
  await user.click(await screen.findByRole("button", { name: "Crear ruta" }));
  await user.type(await screen.findByLabelText("Nombre"), "Ruta"); await user.selectOptions(screen.getByLabelText("Dificultad"), "easy");
  await user.selectOptions(screen.getByLabelText("Tipo de recorrido"), "linear"); await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar"); await user.click(screen.getByRole("button", { name: "Consultar listado" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Crear ruta" })).toBeEnabled());
  expect(fetch.mock.calls.filter(([path, options]) => path === "/api/v1/admin/routes" && options.method === "POST")).toHaveLength(1);
});

it("muestra catálogo vacío y recupera errores de consulta", async () => {
  let failing = true; const user = userEvent.setup();
  setup(path => path === "/api/v1/admin/routes" ? failing ? problem(503) : Response.json({ items: [] }) : undefined);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar las rutas");
  failing = false; await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("No hay rutas registradas.")).toBeVisible();
});

it("retira los datos administrativos al cambiar de sesión", async () => {
  setup(); await screen.findByRole("button", { name: "Ver ruta Ruta local" });
  await act(async () => { await replaceSession(client, anonymousSession); });
  await waitFor(() => expect(screen.queryByRole("button", { name: "Ver ruta Ruta local" })).not.toBeInTheDocument());
});

it.each([route, local])("edita parcialmente la ruta administrativa $name sin transferirla", async item => {
  const user = userEvent.setup(), full = { ...item, shortDescription: "Anterior", fullDescription: null, points: [] };
  const fetch = setup((path, options) => {
    if (path === `/api/v1/admin/routes/${item.id}` && options.method === "PATCH") return Response.json({ ...full, shortDescription: null });
    if (path === `/api/v1/admin/routes/${item.id}`) return Response.json(full);
  });
  await user.click(await screen.findByRole("button", { name: `Ver ruta ${item.name}` }));
  const field = await screen.findByLabelText("Descripción breve", { selector: "#edit-route-shortDescription" }); await user.clear(field);
  await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  expect(await screen.findByText("Cambios guardados.")).toBeVisible();
  const [, options] = fetch.mock.calls.find(([path, config]) => path === `/api/v1/admin/routes/${item.id}` && config.method === "PATCH");
  expect(JSON.parse(options.body)).toEqual({ shortDescription: null }); expect(options.headers["X-CSRF-Token"]).toBe(token);
  expect(client.getQueryData(["private", "managed-routes", actor.id, null, item.id])).toMatchObject({ originEstablishmentId: item.originEstablishmentId, responsibleEstablishmentId: item.responsibleEstablishmentId });
});
it("protege cambios pendientes y presenta el conflicto 409", async () => {
  const user = userEvent.setup(); setup((path, options) => path === `/api/v1/admin/routes/${route.id}` && options.method === "PATCH" ? problem(409) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  const name = await screen.findByLabelText("Nombre", { selector: "#edit-route-name" }); await user.type(name, " cambio");
  await user.click(screen.getByRole("link", { name: "Usuarios", exact: true })); expect(await screen.findByRole("alertdialog")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Seguir editando" })); await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("protegidas por reservas"); expect(name).toHaveValue("Ruta central cambio");
});
it("ofrece consultar tras un PATCH incierto sin repetirlo", async () => {
  const user = userEvent.setup(); const fetch = setup((path, options) => path === `/api/v1/admin/routes/${route.id}` && options.method === "PATCH" ? problem(503) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  await user.type(await screen.findByLabelText("Nombre", { selector: "#edit-route-name" }), " cambio"); await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar"); await user.click(screen.getByRole("button", { name: "Consultar detalle" }));
  expect(await screen.findByRole("heading", { name: "Valores persistidos" })).toBeVisible();
  expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/admin/routes/${route.id}` && options.method === "PATCH")).toHaveLength(1);
});

it("mantiene un único PATCH simultáneo y asocia el error 422 al control", async () => {
  const user = userEvent.setup(); let resolvePatch;
  const fetch = setup((path, options) => path === `/api/v1/admin/routes/${route.id}` && options.method === "PATCH" ? new Promise(resolve => { resolvePatch = resolve; }) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  const field = await screen.findByLabelText("Nombre", { selector: "#edit-route-name" }); await user.type(field, " cambio");
  const form = document.getElementById("managed-route-general-form"); act(() => { fireEvent.submit(form); fireEvent.submit(form); });
  await waitFor(() => expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/admin/routes/${route.id}` && options.method === "PATCH")).toHaveLength(1));
  await act(async () => resolvePatch(Response.json({ status: 422, errors: [{ source: "body", field: "/name", detail: "privado" }] }, { status: 422, headers: { "Content-Type": "application/problem+json" } })));
  await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true")); expect(screen.queryByText("privado")).not.toBeInTheDocument();
});

it.each([route, local, { ...route, publicationStatus: "published" }])("guarda puntos administrativos de $name sin cambiar responsabilidad", async item => {
  const user = userEvent.setup(), original = [{ id: "91", sortOrder: 10, role: "departure", name: null, latitude: 40, longitude: -3, establishmentId: null },
    { id: "92", sortOrder: 90, role: "arrival", name: null, latitude: 40, longitude: -3, establishmentId: null }];
  const full = { ...item, fullDescription: null, points: original };
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${item.id}/points` && options.method === "PUT") return Response.json({ items: [ { ...original[1], sortOrder: 1, role: "departure" }, { ...original[0], sortOrder: 2, role: "arrival" } ] });
    if (path === `/api/v1/admin/routes/${item.id}`) return Response.json(full);
  });
  await user.click(await screen.findByRole("button", { name: `Ver ruta ${item.name}` }));
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  await user.click(screen.getByRole("button", { name: "Bajar punto 1" }));
  expect(pointsEditor().getByText("01")).toBeVisible();
  expect(pointsEditor().getByText("Salida")).toBeVisible();
  await savePoints(user);
  expect(await screen.findByText("Recorrido guardado.")).toBeVisible();
  const [, options] = fetch.mock.calls.find(([path, config]) => path === `/api/v1/routes/${item.id}/points` && config.method === "PUT");
  const body = JSON.parse(options.body); expect(Object.keys(body)).toEqual(["points"]); expect(body.points.map(point => point.id)).toEqual(["92", "91"]);
  expect(body.points.map(point => point.sortOrder)).toEqual([1, 2]); expect(body.points.map(point => point.role)).toEqual(["departure", "arrival"]); expect(options.headers["X-CSRF-Token"]).toBe(token);
  expect(client.getQueryData(["private", "managed-routes", actor.id, null, item.id])).toMatchObject({ originEstablishmentId: item.originEstablishmentId, responsibleEstablishmentId: item.responsibleEstablishmentId });
});
it("conserva ambos borradores y muestra conflicto de puntos", async () => {
  const user = userEvent.setup(); setup((path, options) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT" ? problem(409) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  const name = await screen.findByLabelText("Nombre", { selector: "#edit-route-name" }); await user.type(name, " pendiente");
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" })); await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  await user.type(pointField("Latitud"), "41"); await user.type(pointField("Longitud"), "-3");
  await savePoints(user); expect(await screen.findByText(/protegido por reservas confirmadas/u)).toBeVisible();
  expect(name).toHaveValue("Ruta central pendiente"); await user.click(screen.getByRole("link", { name: "Usuarios", exact: true }));
  expect(await screen.findByRole("alertdialog")).toBeVisible(); await user.click(screen.getByRole("button", { name: "Seguir editando" }));
});

it("asocia el error 422 administrativo al punto y conserva el borrador", async () => {
  const user = userEvent.setup(); setup((path, options) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT"
    ? Response.json({ status: 422, errors: [{ source: "body", field: "/points/0/latitude", detail: "interno" }] }, { status: 422, headers: { "Content-Type": "application/problem+json" } }) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" })); await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  const lat = pointField("Latitud"); await user.type(lat, "41"); await user.type(pointField("Longitud"), "-3");
  await savePoints(user); await waitFor(() => expect(lat).toHaveAttribute("aria-invalid", "true"));
  expect(screen.queryByText("interno")).not.toBeInTheDocument();
});
it("recupera identificadores administrativos tras respuesta incierta sin reenviar", async () => {
  const user = userEvent.setup(); let committed = false;
  const saved = { id: "111", sortOrder: 1, role: "departure", name: null, latitude: 41, longitude: -3, establishmentId: null };
  const fetch = setup((path, options) => {
    if (path === `/api/v1/routes/${route.id}/points` && options.method === "PUT") { committed = true; return problem(503); }
    if (path === `/api/v1/admin/routes/${route.id}`) return Response.json({ ...detail, points: committed ? [saved] : [] });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" })); await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  await user.type(pointField("Latitud"), "41"); await user.type(pointField("Longitud"), "-3");
  await savePoints(user); await user.click(await screen.findByRole("button", { name: "Consultar recorrido persistido" }));
  expect(await screen.findByText(/se han recuperado sus identificadores/u)).toBeVisible();
  expect(client.getQueryData(["private", "managed-routes", actor.id, null, route.id]).points[0].id).toBe("111");
  expect(fetch.mock.calls.filter(([path, options]) => path === `/api/v1/routes/${route.id}/points` && options.method === "PUT")).toHaveLength(1);
});

it("autocompleta una asociación nueva y conserva los datos de un establecimiento histórico", async () => {
  const user = userEvent.setup();
  const historical = { id: "91", sortOrder: 1, role: "departure", name: "Parada histórica", latitude: 41, longitude: -4, establishmentId: otherVenue.id };
  const arrival = { id: "92", sortOrder: 2, role: "arrival", name: "Llegada", latitude: 42, longitude: -5, establishmentId: null };
  const endpoint = `/api/v1/routes/${route.id}/points`;
  const fetch = setup((path, options) => {
    if (path === `/api/v1/admin/routes/${route.id}`) return Response.json({ ...detail, points: [historical, arrival] });
    if (path === endpoint && options.method === "PUT") return Response.json({ items: JSON.parse(options.body).points });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  await user.click(await screen.findByRole("button", { name: "Editar recorrido" }));
  expect(pointField("Establecimiento")).toHaveValue(otherVenue.id);
  expect(pointsEditor().getByRole("option", { name: "CafeRacer histórico (no disponible)" })).toBeDisabled();
  const activeOption = await pointsEditor().findAllByRole("option", { name: venue.tradeName });
  expect(activeOption).toHaveLength(2);
  await user.selectOptions(pointField("Establecimiento", 2), venue.id);
  expect(pointField("Nombre", 2)).toHaveValue(venue.tradeName);
  expect(pointField("Latitud", 2)).toHaveValue(String(coordinates.latitude));
  expect(pointField("Longitud", 2)).toHaveValue(String(coordinates.longitude));
  expect(pointField("Latitud", 2)).toHaveAttribute("readonly");
  await user.selectOptions(pointField("Establecimiento", 2), "");
  expect(pointField("Latitud", 2)).not.toHaveAttribute("readonly");
  expect(pointField("Latitud", 2)).toHaveValue(String(coordinates.latitude));
  await savePoints(user);
  expect(await screen.findByText("Recorrido guardado.")).toBeVisible();
  const [, options] = fetch.mock.calls.find(([path, config]) => path === endpoint && config.method === "PUT");
  expect(JSON.parse(options.body).points).toEqual([
    historical, { ...arrival, name: venue.tradeName, latitude: coordinates.latitude, longitude: coordinates.longitude },
  ]);
});

it("confirma la primera publicación local y conserva el origen", async () => {
  const user = userEvent.setup(), full = { ...local, fullDescription: null, points: [] }, published = { ...full, publicationStatus: "published", responsibleEstablishmentId: null };
  let done = false; const fetch = setup((path, options) => {
    if (path === "/api/v1/admin/routes/2/publish" && options.method === "POST") { done = true; return Response.json(published); }
    if (path === "/api/v1/admin/routes/2") return Response.json(done ? published : full);
    if (path === "/api/v1/admin/routes") return Response.json({ items: [done ? { ...local, publicationStatus: "published", responsibleEstablishmentId: null } : local, route] });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta local" }));
  await user.click(await screen.findByRole("button", { name: "Publicar" }));
  expect(screen.getByRole("dialog", { name: /Confirmar (publicación|retirada)/u })).toHaveTextContent("permanentemente");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(fetch.mock.calls.some(([path]) => path.endsWith("/publish"))).toBe(false);
  expect(screen.getByRole("button", { name: "Publicar" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Publicar" })); await user.click(screen.getByRole("button", { name: "Confirmar publicación" }));
  expect(await screen.findByText("Ruta publicada.")).toBeVisible();
  const [, options] = fetch.mock.calls.find(([path]) => path.endsWith("/publish")); expect(options.body).toBeUndefined(); expect(options.headers["X-CSRF-Token"]).toBe(token);
  expect(client.getQueryData(["private", "managed-routes", actor.id, null, "2"])).toMatchObject({ originEstablishmentId: "7", responsibleEstablishmentId: null, publicationStatus: "published" });
  expect(screen.getByRole("button", { name: "Retirar" })).toBeVisible();
});
it("retira y republica sin ofrecer transiciones incompatibles", async () => {
  const user = userEvent.setup(); let state = "published";
  setup((path, options) => {
    if (path.endsWith("/withdraw") && options.method === "POST") { state = "withdrawn"; return Response.json({ ...detail, publicationStatus: state }); }
    if (path.endsWith("/publish") && options.method === "POST") { state = "published"; return Response.json({ ...detail, publicationStatus: state }); }
    if (path === `/api/v1/admin/routes/${route.id}`) return Response.json({ ...detail, publicationStatus: state });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  await user.click(await screen.findByRole("button", { name: "Retirar" })); expect(screen.getByRole("dialog", { name: /Confirmar (publicación|retirada)/u })).toHaveTextContent("no se cancelan salidas ni reservas");
  await user.click(screen.getByRole("button", { name: "Confirmar retirada" })); await screen.findByText("Ruta retirada del catálogo.");
  await user.click(screen.getByRole("button", { name: "Publicar" })); expect(screen.getByRole("dialog", { name: /Confirmar (publicación|retirada)/u })).toHaveTextContent("responsabilidad permanece");
  await user.click(screen.getByRole("button", { name: "Confirmar publicación" })); expect(await screen.findByText("Ruta publicada.")).toBeVisible();
});
it("bloquea publicación con borradores y recupera una respuesta incierta sin reenvío", async () => {
  const user = userEvent.setup(); let writes = 0; const fetch = setup((path, options) => {
    if (path === `/api/v1/admin/routes/${route.id}/publish` && options.method === "POST") { writes++; return problem(503); }
    if (path === `/api/v1/admin/routes/${route.id}`) return Response.json({ ...detail, publicationStatus: writes ? "published" : "unpublished" });
  });
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  await user.type(await screen.findByLabelText("Nombre", { selector: "#edit-route-name" }), " cambio"); expect(screen.getByRole("button", { name: "Publicar" })).toBeDisabled();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true); await user.click(screen.getByRole("button", { name: "Cerrar ventana" })); confirm.mockRestore();
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" }));
  await user.click(screen.getByRole("button", { name: "Publicar" })); await user.click(screen.getByRole("button", { name: "Confirmar publicación" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar"); await user.click(screen.getByRole("button", { name: "Consultar estado persistido" }));
  expect(await screen.findByRole("button", { name: "Retirar" })).toBeVisible();
  expect(fetch.mock.calls.filter(([path, options]) => path.endsWith("/publish") && options.method === "POST")).toHaveLength(1);
});

it("impide dos confirmaciones y presenta el conflicto 409", async () => {
  const user = userEvent.setup(); let resolvePost;
  const fetch = setup((path, options) => path === `/api/v1/admin/routes/${route.id}/publish` && options.method === "POST" ? new Promise(resolve => { resolvePost = resolve; }) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" })); await user.click(await screen.findByRole("button", { name: "Publicar" }));
  const button = screen.getByRole("button", { name: "Confirmar publicación" }); act(() => { fireEvent.click(button); fireEvent.click(button); });
  await waitFor(() => expect(fetch.mock.calls.filter(([path, options]) => path.endsWith("/publish") && options.method === "POST")).toHaveLength(1));
  await act(async () => resolvePost(problem(409))); expect(await screen.findByRole("alert")).toHaveTextContent("incompleta");
  expect(screen.getByRole("button", { name: "Publicar" })).toBeEnabled();
});

it.each([401, 403, 404])("gestiona rechazo %s al publicar sin confirmar la operación", async status => {
  const user = userEvent.setup(); const fetch = setup((path, options) => path === `/api/v1/admin/routes/${route.id}/publish` && options.method === "POST" ? problem(status) : undefined);
  await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta central" })); await user.click(await screen.findByRole("button", { name: "Publicar" }));
  await user.click(screen.getByRole("button", { name: "Confirmar publicación" }));
  if (status === 404) expect(await screen.findByRole("alert")).toHaveTextContent("ya no está disponible");
  else if (status === 403) expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  else await screen.findByRole("heading", { name: "Iniciar sesión" });
  expect(screen.queryByText("Ruta publicada.")).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([path, options]) => path.endsWith("/publish") && options.method === "POST")).toHaveLength(1);
});
