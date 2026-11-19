import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";

const actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { id: "9", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const base = "/api/v1/establishments/7/events", token = "a".repeat(43);
const summary = { type: "event", id: "9007199254740993", title: "Encuentro", establishmentId: "7", establishmentName: "Cafe",
  startsAt: "2030-06-02T10:00:00.000Z", expectedEndAt: "2030-06-02T12:00:00.000Z", cancelled: false, publicationStatus: "unpublished" };
const detail = { ...summary, description: "Descripcion", accessMode: "registered_users", capacity: 5, creditCost: 2,
  registrationStartsAt: "2030-06-01T08:00:00.000Z", registrationEndsAt: "2030-06-02T09:00:00.000Z", availablePlaces: 4 };
const problem = status => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); });
afterEach(() => { client.clear(); vi.unstubAllGlobals(); });
function setup(handler, sessionActor = actor) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: sessionActor });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const result = await handler?.(path, options); if (result) return result;
    if (path.endsWith("/images")) return Response.json({ items: [] });
    if (path === base) return Response.json({ items: [summary] });
    if (path === `${base}/${summary.id}`) return Response.json(detail);
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [{ id: "7", tradeName: "Cafe", address: "A", active: true }, { id: "8", tradeName: "Otro", address: "B", active: true }] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/gestion/establecimientos/7/eventos"] });
  fetch.router = router; render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return fetch;
}
async function openEdit() {
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: "Editar evento" }));
}
function change(label, value) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
async function fillCreation(mode) {
  await user.click(await screen.findByRole("button", { name: "Crear evento" }));
  change("Título", "Nuevo"); change("Descripción", "Texto");
  change("Inicio (Europe/Madrid)", "2030-06-02T12:00"); change("Fin previsto (Europe/Madrid)", "2030-06-02T14:00");
  if (mode !== "informational") { await user.selectOptions(screen.getByLabelText("Modalidad"), mode);
    change("Apertura de inscripción (Europe/Madrid)", "2030-06-01T10:00"); change("Cierre de inscripción (Europe/Madrid)", "2030-06-02T11:00");
    change("Capacidad", "5"); change("Coste en créditos", "2"); }
}
it.each([actor, admin])("consulta listado y detalle privado con sus estados y navegación para $administrativeRole", async sessionActor => {
  setup(undefined, sessionActor); await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }, { timeout: 5000 }));
  const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
  expect(nav.getAllByRole("link")).toHaveLength(8);
  expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", "/gestion/establecimientos/7/eventos");
  expect(nav.getByRole("link", { name: "Créditos promocionales" })).toHaveAttribute("href", "/gestion/establecimientos/7/creditos");
  expect(await screen.findByText(/Plazas disponibles: 4/u)).toBeVisible(); expect(screen.getByText(/Reservable para usuarios/u)).toBeVisible();
  expect(screen.getByRole("button", { name: "Publicar evento" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Cancelar evento" })).toBeVisible();
});
it.each(["informational", "registered_users", "active_members"])("crea la modalidad %s con CSRF y horas de Madrid", async mode => {
  let body; const fetch = setup((path, options) => {
    if (path === base && options.method === "POST") { body = JSON.parse(options.body);
      const result = { ...detail, ...body, id: "10", title: "Nuevo", availablePlaces: mode === "informational" ? null : 5 };
      return Response.json(result, { status: 201 }); }
  });
  await fillCreation(mode); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  await waitFor(() => expect(body).toBeDefined());
  expect(body.accessMode).toBe(mode); expect(body.startsAt).toBe("2030-06-02T10:00:00Z");
  expect(body.capacity).toBe(mode === "informational" ? null : 5);
  expect(fetch.mock.calls.find(([path, opt]) => path === base && opt.method === "POST")[1].headers["X-CSRF-Token"]).toBe(token);
});
it("edita parcialmente y envía cuatro nulos al convertir a informativo", async () => {
  let body; setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { body = JSON.parse(options.body);
    return Response.json({ ...detail, ...body, availablePlaces: null }); } });
  client.setQueryData(["activities", "event", summary.id], { title: "cached" });
  await openEdit(); await user.selectOptions(screen.getByLabelText("Modalidad"), "informational");
  expect(screen.queryByLabelText("Capacidad")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  await waitFor(() => expect(body).toEqual({ accessMode: "informational", capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null }));
  expect(await screen.findByText("Evento guardado correctamente.")).toBeVisible();
  expect(client.getQueryState(["activities", "event", summary.id]).isInvalidated).toBe(true);
});
it("mantiene el borrador ante un conflicto y protege navegación interna", async () => {
  const fetch = setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? problem(409) : null);
  await openEdit(); change("Título", "Cambio"); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/reservas confirmadas/iu);
  expect(screen.getByLabelText("Título")).toHaveValue("Cambio");
  await user.click(within(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).getByRole("link", { name: "Rutas" })); const dialog = await screen.findByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/7/eventos");
  const reload = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(reload); expect(reload.defaultPrevented).toBe(true);
});
it("permite reasignar solo al administrador y cambia al contexto de destino", async () => {
  let body; const fetch = setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { body = JSON.parse(options.body);
    return Response.json({ ...detail, ...body, establishmentName: "Otro" }); } }, admin);
  await openEdit(); await user.selectOptions(await screen.findByLabelText("Establecimiento de destino"), "8");
  await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  await waitFor(() => expect(body).toEqual({ establishmentId: "8" }));
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/8/eventos"));
});
it("bloquea el reenvío incierto y permite consultar el detalle sin perder el borrador", async () => {
  let writes = 0; setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { writes++; return problem(503); } });
  await openEdit(); expect(screen.queryByLabelText("Establecimiento de destino")).not.toBeInTheDocument();
  change("Título", "Borrador"); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/No se conoce el resultado/u);
  await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
  expect(await screen.findByText("Estado persistido")).toBeVisible(); expect(screen.getByLabelText("Título")).toHaveValue("Borrador");
  await user.click(screen.getByRole("button", { name: "Conservar borrador" })); expect(writes).toBe(1);
});
it("rechaza horas inexistentes y exige seleccionar la ocurrencia repetida", async () => {
  setup(); await user.click(await screen.findByRole("button", { name: "Crear evento" })); change("Título", "Nuevo"); change("Descripción", "Texto");
  change("Inicio (Europe/Madrid)", "2026-03-29T02:30"); change("Fin previsto (Europe/Madrid)", "2026-03-29T04:00");
  await user.click(screen.getByRole("button", { name: "Guardar evento" })); expect(await screen.findByText(/exista en Europe\/Madrid/u)).toBeVisible();
  change("Inicio (Europe/Madrid)", "2026-10-25T02:30"); expect(screen.getByLabelText("Ocurrencia de inicio")).toBeVisible();
});
it("impide acceso a otro establecimiento sin consultar datos privados", async () => {
  const fetch = setup(null, { ...actor, managedEstablishmentId: "8" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(fetch.mock.calls.some(([path]) => path === base)).toBe(false);
});

it("asocia errores 422 al control sin mostrar texto arbitrario del servidor", async () => {
  setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? Response.json({ status: 422, errors: [{ source: "body", field: "/title", detail: "dato privado" }] }, { status: 422, headers: { "Content-Type": "application/problem+json" } }) : null);
  await openEdit(); change("Título", "Nuevo título"); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  expect(await screen.findByText("Revisa este campo.")).toBeVisible(); const control = screen.getByLabelText("Título");
  expect(control).toHaveAttribute("aria-invalid", "true"); expect(control).toHaveAttribute("aria-describedby", "event-title-error");
  expect(screen.queryByText("dato privado")).not.toBeInTheDocument();
});
it("limpia el acceso privado cuando caduca la sesión durante una edición", async () => {
  setup((path, options) => path === `${base}/${summary.id}` && options.method === "PATCH" ? problem(401) : null);
  await openEdit(); change("Título", "Privado"); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  await waitFor(() => expect(screen.queryByDisplayValue("Privado")).not.toBeInTheDocument());
  expect(client.getQueryData(["auth", "session"])).toMatchObject({ authenticated: false });
});
it("trata el listado vacío y permite recuperar un error de lectura", async () => {
  let failed = true; setup(path => path === base ? failed ? problem(503) : Response.json({ items: [] }) : null);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar los eventos");
  failed = false; await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("No hay eventos en este establecimiento.")).toBeVisible();
});
it("consulta el listado tras creación incierta sin repetir la operación", async () => {
  let writes = 0; setup((path, options) => { if (path === base && options.method === "POST") { writes++; return problem(503); } });
  await fillCreation("informational"); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/No se conoce el resultado/u);
  await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
  expect(await screen.findByText(/Consulta el listado actualizado/u)).toBeVisible(); expect(writes).toBe(1);
});
it("impide envíos simultáneos antes de recibir la primera respuesta", async () => {
  let finish, writes = 0; setup((path, options) => { if (path === `${base}/${summary.id}` && options.method === "PATCH") { writes++;
    return new Promise(resolve => { finish = () => resolve(Response.json({ ...detail, title: "Nuevo" })); }); } });
  await openEdit(); change("Título", "Nuevo"); const form = screen.getByRole("button", { name: "Guardar evento" }).closest("form");
  fireEvent.submit(form); fireEvent.submit(form); await waitFor(() => expect(writes).toBe(1));
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled(); finish();
  expect(await screen.findByText("Evento guardado correctamente.")).toBeVisible(); expect(writes).toBe(1);
});

it("recupera una reasignación incierta consultando el contexto de destino", async () => {
  let writes = 0; const fetch = setup((path, options) => {
    if (path === `${base}/${summary.id}` && options.method === "PATCH") { writes++; return problem(503); }
    if (path === `/api/v1/establishments/8/events/${summary.id}`) return Response.json({ ...detail, establishmentId: "8", establishmentName: "Otro" });
  }, admin);
  await openEdit(); await user.selectOptions(await screen.findByLabelText("Establecimiento de destino"), "8");
  await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  await user.click(await screen.findByRole("button", { name: "Consultar estado actual" }));
  await user.click(await screen.findByRole("button", { name: "Ir al establecimiento de destino" }));
  await waitFor(() => expect(fetch.router.state.location.pathname).toBe("/gestion/establecimientos/8/eventos")); expect(writes).toBe(1);
});
it("conserva el borrador si no se puede recuperar el detalle", async () => {
  let reads = 0; setup((path, options) => {
    if (path === `${base}/${summary.id}` && options.method === "PATCH") return problem(503);
    if (path === `${base}/${summary.id}` && ++reads > 1) return problem(503);
  });
  await openEdit(); change("Título", "Borrador protegido"); await user.click(screen.getByRole("button", { name: "Guardar evento" }));
  await user.click(await screen.findByRole("button", { name: "Consultar estado actual" }));
  expect(await screen.findByText(/No se ha podido consultar el estado/u)).toBeVisible();
  expect(screen.getByDisplayValue("Borrador protegido")).toBeVisible();
});

it("publica, retira y republica, actualizando detalle, listado y consultas públicas", async () => {
  let current = { ...detail }; const posts = [];
  const fetch = setup((path, options) => {
    if (path === base) return Response.json({ items: [{ ...summary, publicationStatus: current.publicationStatus }] });
    if (path === `${base}/${summary.id}`) return Response.json(current);
    if (path.startsWith(`${base}/${summary.id}/`) && options.method === "POST") {
      const action = path.split("/").at(-1); posts.push({ action, options }); current = { ...current, publicationStatus: action === "publish" ? "published" : "withdrawn" };
      return Response.json(current);
    }
  });
  client.setQueryData(["activities", "list", "all"], { items: [] });
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  for (const [label, confirmation, result] of [["Publicar evento", "Confirmar publicación", "Evento publicado."], ["Retirar evento", "Confirmar retirada", "Evento retirado."], ["Publicar evento", "Confirmar publicación", "Evento publicado."]]) {
    await user.click(await screen.findByRole("button", { name: label }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: confirmation }));
    expect(await screen.findByText(result)).toBeVisible();
  }
  expect(posts.map(item => item.action)).toEqual(["publish", "withdraw", "publish"]);
  expect(posts.every(item => item.options.body === undefined && item.options.headers["X-CSRF-Token"] === token)).toBe(true);
  expect(client.getQueryState(["activities", "list", "all"]).isInvalidated).toBe(true);
  expect(fetch.mock.calls.filter(([path]) => path === base).length).toBeGreaterThan(1);
});
it.each(["unpublished", "published", "withdrawn"])("confirma o desiste de la cancelación en estado %s", async status => {
  let state = { ...detail, publicationStatus: status }, writes = 0;
  setup(path => { if (path === `${base}/${summary.id}/cancel`) { writes++; state = { ...state, cancelled: true }; return Response.json(state); }
    if (path === `${base}/${summary.id}`) return Response.json(state); });
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: "Cancelar evento" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent(/irreversible.*reservas confirmadas.*créditos históricos/iu);
  expect(screen.getByRole("alertdialog")).toHaveTextContent(/No cambia automáticamente el estado de publicación/iu);
  expect(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Volver" })).toHaveFocus();
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Volver" })); expect(writes).toBe(0);
  await user.click(screen.getByRole("button", { name: "Cancelar evento" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar cancelación" }));
  expect(await screen.findByText("Evento cancelado.")).toBeVisible(); expect(writes).toBe(1);
  expect(screen.queryByRole("button", { name: "Cancelar evento" })).not.toBeInTheDocument();
  if (status === "published") expect(screen.getByRole("button", { name: "Retirar evento" })).toBeVisible();
});
it.each(["withdraw", "cancel"])("muestra conflictos de %s sin modificar el estado", async action => {
  setup((path, options) => { if (path === `${base}/${summary.id}`) return Response.json({ ...detail, publicationStatus: "published" });
    if (path === `${base}/${summary.id}/${action}` && options.method === "POST") return problem(409); });
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: action === "withdraw" ? "Retirar evento" : "Cancelar evento" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: action === "withdraw" ? "Confirmar retirada" : "Confirmar cancelación" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/plazo o las reservas confirmadas/u);
  expect(screen.getByText(/Publicado · No cancelado/u)).toBeVisible();
});
it("bloquea los cambios de estado durante la edición", async () => {
  setup(); await openEdit(); change("Título", "Pendiente");
  expect(screen.getByRole("button", { name: "Publicar evento" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancelar evento" })).toBeDisabled();
});
it("evita un doble envío y recupera una respuesta incierta por consulta", async () => {
  let finish, writes = 0, current = { ...detail };
  setup(path => {
    if (path === `${base}/${summary.id}/publish`) { writes++; return new Promise(resolve => { finish = () => { current = { ...current, publicationStatus: "published" }; resolve(problem(503)); }; }); }
    if (path === `${base}/${summary.id}`) return Response.json(current);
  });
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: "Publicar evento" }));
  const confirm = within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar publicación" });
  fireEvent.click(confirm); fireEvent.click(confirm); await waitFor(() => expect(writes).toBe(1));
  expect(screen.getByRole("button", { name: "Procesando…" })).toBeDisabled(); finish();
  await user.click(await screen.findByRole("button", { name: "Consultar estado persistido" }));
  expect(await screen.findByText(/Estado actualizado/u)).toBeVisible();
  expect(screen.getByRole("button", { name: "Retirar evento" })).toBeVisible(); expect(writes).toBe(1);
});
it("elimina los datos privados si la sesión caduca durante la acción", async () => {
  setup((path, options) => path === `${base}/${summary.id}/publish` && options.method === "POST" ? problem(401) : null);
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: "Publicar evento" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar publicación" }));
  await waitFor(() => expect(screen.queryByText("Descripcion")).not.toBeInTheDocument());
  expect(client.getQueryData(["auth", "session"])).toMatchObject({ authenticated: false });
});

it("trata un 404 como recurso no disponible y pide consultar antes de otra acción", async () => {
  setup((path, options) => path === `${base}/${summary.id}/publish` && options.method === "POST" ? problem(404) : null);
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: "Publicar evento" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar publicación" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/ya no está disponible/u);
  expect(screen.queryByRole("button", { name: "Publicar evento" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Consultar estado persistido" })).toBeVisible();
});
it("retira los datos privados si se pierden los permisos durante una acción", async () => {
  setup((path, options) => path === `${base}/${summary.id}/publish` && options.method === "POST" ? problem(403) : null);
  await user.click(await screen.findByRole("button", { name: "Ver evento Encuentro" }));
  await user.click(await screen.findByRole("button", { name: "Publicar evento" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar publicación" }));
  await waitFor(() => expect(screen.queryByText("Descripcion")).not.toBeInTheDocument());
  expect(client.getQueryData([...eventsKeyForTest(), summary.id])).toBeUndefined();
});
function eventsKeyForTest() { return ["private", "managed-events", actor.id, "7"]; }
