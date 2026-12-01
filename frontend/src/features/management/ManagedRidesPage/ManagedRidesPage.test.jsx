import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";

const actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { id: "9", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const base = "/api/v1/establishments/7/organized-rides", token = "a".repeat(43);
const publicRoute = { id: "9007199254740993", name: "Ruta pública", shortDescription: null, geographicArea: null, approximateDistanceKm: null,
  estimatedDurationMinutes: null, difficulty: "easy", routeType: "linear", offroadPercentage: null, hasGpx: false };
const local = { ...publicRoute, id: "101", name: "Ruta local", publicationStatus: "unpublished", originEstablishmentId: "7", responsibleEstablishmentId: "7" };
const central = { ...local, id: "102", name: "Ruta central", originEstablishmentId: null, responsibleEstablishmentId: null };
const foreign = { ...local, id: "103", name: "Ruta ajena", originEstablishmentId: "8", responsibleEstablishmentId: "8" };
const points = [{ id: "11", sortOrder: 10, role: "departure", name: null, latitude: 40, longitude: -3, establishmentId: null },
  { id: "12", sortOrder: 30, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null }];
const route = { ...local, fullDescription: null, points };
const publicDetail = { ...publicRoute, fullDescription: null, points };
const cleanRoute = { ...publicDetail, id: local.id, name: local.name };
const summary = { type: "ride", id: "9007199254740994", title: "Salida", establishmentId: "7", establishmentName: "Cafe",
  startsAt: "2030-06-02T10:00:00.000Z", expectedEndAt: "2030-06-02T12:00:00.000Z", cancelled: false, publicationStatus: "unpublished" };
const detail = { ...summary, description: null, participationConditions: "Casco", meetingPoint: "Plaza", capacity: 5, creditCost: 2,
  registrationStartsAt: "2030-06-01T08:00:00.000Z", registrationEndsAt: "2030-06-02T09:00:00.000Z", availablePlaces: 4, route: cleanRoute };
const problem = status => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); });
afterEach(() => { client.clear(); vi.unstubAllGlobals(); });
function setup(handler, sessionActor = actor) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: sessionActor });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const params = path.startsWith(`${base}?`) ? new URLSearchParams(path.split("?")[1]) : null;
    if (params) path = base;
    const result = await handler?.(path, options);
    if (params) {
      const response = result ?? Response.json({ items: [summary] }); if (!response.ok) return response;
      const { items } = await response.json(), page = Number(params.get("page")), pageSize = Number(params.get("pageSize")), name = (params.get("name") ?? "").toLowerCase(), status = params.get("status"), period = params.get("period");
      const filtered = items.filter(item => item.title.toLowerCase().includes(name) && (!status || (status === "cancelled" ? item.cancelled : item.publicationStatus === status)) && (!period || (period === "upcoming" ? Date.parse(item.startsAt) >= Date.now() : Date.parse(item.startsAt) < Date.now())));
      return Response.json({ items: filtered.slice((page - 1) * pageSize, page * pageSize), pagination: { page, pageSize, hasNextPage: filtered.length > page * pageSize } });
    }
    if (result) return result;
    if (path.endsWith("/images")) return Response.json({ items: [] });
    if (path === base) return Response.json({ items: [summary] });
    if (path === `${base}/${summary.id}`) return Response.json(detail);
    if (path === "/api/v1/routes") return Response.json({ items: [publicRoute] });
    if (path === `/api/v1/routes/${publicRoute.id}`) return Response.json(publicDetail);
    if (path === "/api/v1/establishments/7/routes") return Response.json({ items: [local] });
    if (path === "/api/v1/establishments/7/routes/101") return Response.json(route);
    if (path === "/api/v1/admin/routes") return Response.json({ items: [local, central, foreign] });
    if (path === "/api/v1/admin/routes/101") return Response.json(route);
    if (path === "/api/v1/admin/routes/102") return Response.json({ ...central, fullDescription: null, points });
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [{ id: "7", tradeName: "Cafe", address: "A", active: true }, { id: "8", tradeName: "Otro", address: "B", active: true }] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/gestion/establecimientos/7/salidas"] });
  fetch.router = router; render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return fetch;
}
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("edita la salida en el mismo bloque y conserva las acciones al pie", async () => {
  setup();
  await user.click(await screen.findByRole("button", { name: /^Ver salida Salida,/u }));
  const dialog = await screen.findByRole("dialog", { name: "Salida" });
  const gallery = await within(dialog).findByRole("heading", { name: "Imágenes de la salida" });
  const edit = within(dialog).getByRole("button", { name: "Editar salida" });
  expect(gallery.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await user.click(edit);
  expect(within(dialog).getByLabelText("Título")).toHaveValue("Salida");
  expect(within(dialog).getByLabelText("Punto de encuentro")).toHaveValue("Plaza");
  expect(edit).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Guardar salida" }).form.id).toBe("ride-edit-form");
  await user.click(within(dialog).getByRole("button", { name: "Descartar cambios" }));
  expect(within(dialog).getByText("Punto de encuentro").parentElement).toHaveTextContent("Plaza");
});
it("combina los filtros sobre todas las salidas", async () => {
  setup(path => path === base ? Response.json({ items: [
    { ...summary, id: "1", title: "Ruta futura", startsAt: "2099-06-02T10:00:00.000Z", expectedEndAt: "2099-06-02T12:00:00.000Z", publicationStatus: "published" },
    { ...summary, id: "2", title: "Ruta pasada", startsAt: "2000-06-02T10:00:00.000Z", expectedEndAt: "2000-06-02T12:00:00.000Z", publicationStatus: "published" }
  ] }) : undefined);
  await screen.findByRole("button", { name: /Ver salida Ruta futura/u });
  await user.type(screen.getByLabelText("Buscar por nombre"), "ruta");
  await user.selectOptions(screen.getByLabelText("Estado"), "published");
  await user.selectOptions(screen.getByLabelText("Periodo"), "past");
  expect(screen.getByRole("button", { name: /Ver salida Ruta pasada/u })).toBeVisible();
  expect(screen.queryByRole("button", { name: /Ver salida Ruta futura/u })).not.toBeInTheDocument();
});
async function openEdit() { await user.click(await screen.findByRole("button", { name: /^Ver salida Salida,/u })); await user.click(await screen.findByRole("button", { name: "Editar salida" })); }
async function fillCreation() {
  await user.click(await screen.findByRole("button", { name: "Crear salida" }));
  change("Título", "Nueva"); change("Punto de encuentro", "Plaza");
  change("Inicio (Europe/Madrid)", "2030-06-02T12:00"); change("Fin previsto (Europe/Madrid)", "2030-06-02T14:00");
  change("Apertura de inscripción (Europe/Madrid)", "2030-06-01T10:00"); change("Cierre de inscripción (Europe/Madrid)", "2030-06-02T11:00");
  change("Capacidad", "5"); change("Coste en créditos", "2");
}
it.each([actor, admin])("muestra listado, detalle, datos opcionales, ruta y navegación para $administrativeRole", async sessionActor => {
  setup(undefined, sessionActor);
  const row = await screen.findByRole("button", { name: /^Ver salida Salida,/u }, { timeout: 5000 });
  expect(row).toHaveTextContent(`ID ${summary.id}`);
  expect(row).toHaveTextContent("No publicada · No cancelada");
  expect(row).toHaveTextContent("02/06/2030 12:00");
  await user.click(row);
  const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
  expect(nav.getAllByRole("link")).toHaveLength(8);
  expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", "/gestion/establecimientos/7/salidas");
  expect(nav.getByRole("link", { name: "Créditos promocionales" })).toHaveAttribute("href", "/gestion/establecimientos/7/creditos");
  expect((await screen.findByText("Punto de encuentro")).parentElement).toHaveTextContent("Plaza");
  expect(screen.getByText("Plazas disponibles").parentElement).toHaveTextContent("4"); expect(screen.getByText("Ruta: Ruta local")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Llegada", level: 3 })).toBeVisible();
  expect(screen.getByRole("button", { name: "Publicar salida" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Cancelar salida" })).toBeVisible();
});
it("crea con ruta pública, CSRF, BIGINT y fechas de Madrid", async () => {
  let body; const fetch = setup((path, options) => { if (path === base && options.method === "POST") { body = JSON.parse(options.body);
    return Response.json({ ...detail, ...body, id: "10", title: "Nueva", route: publicDetail, availablePlaces: 5 }, { status: 201 }); } });
  await fillCreation(); await user.selectOptions(await screen.findByLabelText("Ruta asociada"), publicRoute.id);
  expect(await screen.findByText("Recorrido completo.")).toBeVisible(); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  await waitFor(() => expect(body).toBeDefined()); expect(body).toMatchObject({ routeId: publicRoute.id, startsAt: "2030-06-02T10:00:00Z", description: null });
  expect(fetch.mock.calls.find(([path, options]) => path === base && options.method === "POST")[1].headers["X-CSRF-Token"]).toBe(token);
});
it("ofrece rutas locales y rutas centrales solo al administrador", async () => {
  setup(null, admin); await user.click(await screen.findByRole("button", { name: "Crear salida" }));
  const select = await screen.findByLabelText("Ruta asociada");
  expect(await within(select).findByRole("option", { name: /Ruta central/u })).toBeInTheDocument();
  expect(within(select).getByRole("option", { name: /Ruta local/u })).toBeInTheDocument();
  expect(within(select).queryByRole("option", { name: /Ruta ajena/u })).not.toBeInTheDocument();
  await user.selectOptions(select, "102"); expect(await screen.findByText("Recorrido completo.")).toBeVisible();
});
it("rechaza recorrido incompleto antes de enviar", async () => {
  let writes = 0; setup((path, options) => { if (path === `/api/v1/routes/${publicRoute.id}`) return Response.json({ ...publicDetail, points: [points[0]] });
    if (path === base && options.method === "POST") writes++; });
  await fillCreation(); await user.selectOptions(await screen.findByLabelText("Ruta asociada"), publicRoute.id);
  expect(await screen.findByText(/Recorrido incompleto/u)).toBeVisible(); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  expect(await screen.findByText(/Selecciona una ruta autorizada/u)).toBeVisible(); expect(writes).toBe(0);
});
it("conserva ruta retirada ya asociada al editar descripción", async () => {
  let changes; const fetch = setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { changes = JSON.parse(options.body); return Response.json({ ...detail, ...changes }); }
    if (path === "/api/v1/establishments/7/routes") return Response.json({ items: [] }); });
  await openEdit(); change("Descripción", "Nueva descripción"); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  await waitFor(() => expect(changes).toEqual({ description: "Nueva descripción" }));
  expect(fetch.mock.calls.some(([path]) => path === "/api/v1/establishments/7/routes/101")).toBe(false);
  expect(await screen.findByText("Salida guardada correctamente.")).toBeVisible();
});
it("permite reasignar solo al administrador y valida ruta del nuevo contexto", async () => {
  let changes; const fetch = setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { changes = JSON.parse(options.body);
    const { routeId, ...rest } = changes; return Response.json({ ...detail, ...rest, route: routeId ? publicDetail : detail.route, establishmentName: "Otro" }); } }, admin);
  await openEdit(); await user.selectOptions(await screen.findByLabelText("Establecimiento de destino"), "8");
  await user.selectOptions(await screen.findByLabelText("Ruta asociada"), publicRoute.id); expect(await screen.findByText("Recorrido completo.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  await waitFor(() => expect(changes).toMatchObject({ establishmentId: "8", routeId: publicRoute.id }));
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/8/salidas"));
});
it("mantiene cambios ante conflicto 409 y protege la navegación", async () => {
  const fetch = setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? problem(409) : null);
  await openEdit(); expect(screen.queryByLabelText("Establecimiento de destino")).not.toBeInTheDocument(); change("Título", "Cambio");
  await user.click(screen.getByRole("button", { name: "Guardar salida" })); expect(await screen.findByRole("alert")).toHaveTextContent(/reservas confirmadas/u);
  await user.click(within(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).getByRole("link", { name: "Eventos" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Seguir editando" }));
  expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/7/salidas"); expect(screen.getByLabelText("Título")).toHaveValue("Cambio");
});
it("consulta resultado incierto sin repetir el PATCH", async () => {
  let writes = 0; setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { writes++; return problem(503); } });
  await openEdit(); change("Título", "Borrador"); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  await user.click(await screen.findByRole("button", { name: "Consultar estado actual" })); expect(await screen.findByText("Estado persistido")).toBeVisible();
  expect(screen.getByDisplayValue("Borrador")).toBeVisible(); await user.click(screen.getByRole("button", { name: "Conservar borrador" })); expect(writes).toBe(1);
});
it("rechaza acceso sin asignación sin consultar salidas", async () => {
  const fetch = setup(null, { ...actor, managedEstablishmentId: "8" }); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(fetch.mock.calls.some(([path]) => path === base)).toBe(false);
});

it("conserva el borrador si el backend rechaza una ruta que ya no es elegible", async () => {
  setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? problem(403) : null);
  await openEdit(); change("Título", "Borrador"); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/ruta ya no es elegible/u);
  expect(screen.getByLabelText("Título")).toHaveValue("Borrador");
});
it("elimina los datos privados si la sesión expira durante el guardado", async () => {
  setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? problem(401) : null);
  await openEdit(); change("Título", "Privado"); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  await waitFor(() => expect(screen.queryByDisplayValue("Privado")).not.toBeInTheDocument());
  expect(client.getQueryData(["auth", "session"])).toMatchObject({ authenticated: false });
});
it("asocia un error 422 al campo afectado sin exponer el texto del servidor", async () => {
  setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? Response.json({ status: 422, errors: [{ source: "body", field: "/meetingPoint", detail: "privado" }] }, { status: 422, headers: { "Content-Type": "application/problem+json" } }) : null);
  await openEdit(); change("Punto de encuentro", "Nuevo"); await user.click(screen.getByRole("button", { name: "Guardar salida" }));
  expect(await screen.findByText("Revisa este campo.")).toBeVisible(); expect(screen.getByLabelText("Punto de encuentro")).toHaveAttribute("aria-describedby", "ride-meetingPoint-error");
  expect(screen.queryByText("privado")).not.toBeInTheDocument();
});
it("advierte al recargar una salida modificada y permite cancelar la navegación", async () => {
  const fetch = setup(); await openEdit(); change("Título", "Pendiente");
  const before = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(before); expect(before.defaultPrevented).toBe(true);
  await user.click(within(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).getByRole("link", { name: "Eventos" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Seguir editando" }));
  expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/7/salidas");
});

it("recupera una reasignación incierta consultando el nuevo contexto", async () => {
  let writes = 0; const fetch = setup((path, options) => {
    if (path === `${base}/${summary.id}` && options.method === "PATCH") { writes++; return problem(503); }
    if (path === `/api/v1/establishments/8/organized-rides/${summary.id}`) return Response.json({ ...detail, establishmentId: "8", establishmentName: "Otro", route: publicDetail });
  }, admin);
  await openEdit(); await user.selectOptions(await screen.findByLabelText("Establecimiento de destino"), "8");
  await user.selectOptions(await screen.findByLabelText("Ruta asociada"), publicRoute.id); expect(await screen.findByText("Recorrido completo.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Guardar salida" })); await user.click(await screen.findByRole("button", { name: "Consultar estado actual" }));
  await user.click(await screen.findByRole("button", { name: "Ir al establecimiento de destino" }));
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/8/salidas")); expect(writes).toBe(1);
});
it("impide envíos simultáneos de una misma edición", async () => {
  let finish, writes = 0; setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { writes++;
    return new Promise(resolve => { finish = () => resolve(Response.json({ ...detail, title: "Nuevo" })); }); } });
  await openEdit(); change("Título", "Nuevo"); const form = screen.getByRole("button", { name: "Guardar salida" }).form;
  fireEvent.submit(form); fireEvent.submit(form); await waitFor(() => expect(writes).toBe(1));
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled(); finish();
  expect(await screen.findByText("Salida guardada correctamente.")).toBeVisible(); expect(writes).toBe(1);
});

it("presenta el listado vacío y recupera un error de lectura", async () => {
  let failed = true; setup(path => path === base ? failed ? problem(503) : Response.json({ items: [] }) : null);
  expect(await screen.findByRole("alert")).toHaveTextContent(/No se han podido cargar las salidas/u);
  failed = false; await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("No hay salidas en este establecimiento.")).toBeVisible();
});
it("permite reintentar la consulta de un recorrido seleccionado", async () => {
  let failed = true; setup(path => path === `/api/v1/routes/${publicRoute.id}` && failed ? problem(503) : null);
  await fillCreation(); await user.selectOptions(await screen.findByLabelText("Ruta asociada"), publicRoute.id);
  expect(await screen.findByText("No se ha podido comprobar la ruta.")).toBeVisible();
  failed = false; await user.click(screen.getByRole("button", { name: "Reintentar recorrido" }));
  expect(await screen.findByText("Recorrido completo.")).toBeVisible();
});

async function selectRide() { await user.click(await screen.findByRole("button", { name: /^Ver salida Salida,/u })); }
async function confirmAction(label, confirmation) {
  await user.click(screen.getByRole("button", { name: label }));
  const dialog = await screen.findByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: confirmation }));
}
it("publica, retira y republica con CSRF e invalida la agenda", async () => {
  let state = { ...detail }; const actions = [];
  const fetch = setup((path, options) => {
    if (path === base) return Response.json({ items: [{ ...summary, publicationStatus: state.publicationStatus }] });
    if (path === `${base}/${summary.id}`) return Response.json(state);
    if (options.method === "POST" && path.startsWith(`${base}/${summary.id}/`)) {
      actions.push({ path, options }); state = { ...state, publicationStatus: path.endsWith("withdraw") ? "withdrawn" : "published" }; return Response.json(state);
    }
  });
  client.setQueryData(["activities", "test"], { items: [] }); await selectRide();
  await confirmAction("Publicar salida", "Confirmar publicación"); expect(await screen.findByText("Salida publicada.")).toBeVisible();
  expect(client.getQueryState(["activities", "test"]).isInvalidated).toBe(true);
  await confirmAction("Retirar salida", "Confirmar retirada"); expect(await screen.findByText("Salida retirada.")).toBeVisible();
  await confirmAction("Publicar salida", "Confirmar publicación"); expect(await screen.findByText("Salida publicada.")).toBeVisible();
  expect(actions.map(a => a.path.split("/").at(-1))).toEqual(["publish", "withdraw", "publish"]);
  expect(actions.every(a => a.options.headers["X-CSRF-Token"] === token && !a.options.body)).toBe(true);
  expect(fetch).toHaveBeenCalled();
});
it("exige confirmación y conserva publicación y ruta al cancelar", async () => {
  let state = { ...detail, publicationStatus: "published" }, writes = 0;
  setup((path, options) => {
    if (path === base) return Response.json({ items: [{ ...summary, publicationStatus: "published", cancelled: state.cancelled }] });
    if (path === `${base}/${summary.id}`) return Response.json(state);
    if (path === `${base}/${summary.id}/cancel` && options.method === "POST") { writes++; state = { ...state, cancelled: true }; return Response.json(state); }
  });
  await selectRide(); await user.click(screen.getByRole("button", { name: "Cancelar salida" }));
  const dialog = await screen.findByRole("alertdialog"); expect(dialog).toHaveTextContent(/irreversible/u);
  expect(dialog).toHaveTextContent(/créditos históricos/u); expect(dialog).toHaveTextContent(/ruta asociada se conserva/u);
  await user.click(within(dialog).getByRole("button", { name: "Volver" })); expect(writes).toBe(0);
  await confirmAction("Cancelar salida", "Confirmar cancelación"); expect(await screen.findByText("Salida cancelada.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Cancelar salida" })).not.toBeInTheDocument();
  expect(state.publicationStatus).toBe("published"); expect(state.route.id).toBe(cleanRoute.id); expect(writes).toBe(1);
});
it.each([["publish", "unpublished", "Publicar salida", "Confirmar publicación"], ["withdraw", "published", "Retirar salida", "Confirmar retirada"]])("muestra conflicto de %s sin alterar el estado", async (action, status, label, confirm) => {
  setup((path, options) => { if (path === base) return Response.json({ items: [{ ...summary, publicationStatus: status }] });
    if (path === `${base}/${summary.id}`) return Response.json({ ...detail, publicationStatus: status });
    if (path === `${base}/${summary.id}/${action}` && options.method === "POST") return problem(409); });
  await selectRide(); await confirmAction(label, confirm); expect(await screen.findByRole("alert")).toHaveTextContent(/estado, el plazo, las reservas confirmadas o un recorrido incompleto/u);
  expect(screen.getByRole("button", { name: label })).toBeVisible();
});
it("bloquea acciones durante la edición y evita reenvíos de resultados inciertos", async () => {
  let writes = 0, finish; setup((path, options) => { if (path === `${base}/${summary.id}/publish` && options.method === "POST") { writes++; return new Promise(resolve => { finish = () => resolve(problem(503)); }); } });
  await openEdit(); change("Título", "Borrador"); expect(screen.getByRole("button", { name: "Publicar salida" })).toBeDisabled();
  vi.spyOn(window, "confirm").mockReturnValue(true); await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
  await user.click(screen.getByRole("button", { name: "Publicar salida" }));
  const confirm = within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar publicación" });
  fireEvent.click(confirm); fireEvent.click(confirm); await waitFor(() => expect(writes).toBe(1)); finish();
  expect(await screen.findByRole("alert")).toHaveTextContent(/No se conoce el resultado/u);
  await user.click(screen.getByRole("button", { name: "Consultar estado persistido" }));
  expect(await screen.findByText(/Estado actualizado/u)).toBeVisible(); expect(writes).toBe(1);
});

it.each([401, 403, 404])("gestiona el error %i durante una acción de estado", async status => {
  setup((path, options) => path === `${base}/${summary.id}/publish` && options.method === "POST" ? problem(status) : null);
  await selectRide(); await confirmAction("Publicar salida", "Confirmar publicación");
  if (status === 401) await waitFor(() => expect(client.getQueryData(["auth", "session"])).toMatchObject({ authenticated: false }));
  else if (status === 403) await waitFor(() => expect(screen.queryByText("Punto de encuentro: Plaza")).not.toBeInTheDocument());
  else { expect(await screen.findByRole("alert")).toHaveTextContent(/ya no está disponible/u); expect(screen.getByRole("button", { name: "Consultar estado persistido" })).toBeVisible(); }
});
