import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { makeManagedRoute } from "../../../../tests/fixtures/route.js";
import { anonymousSession, replaceSession } from "../../auth/session.js";

const manager = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { ...manager, id: "9", administrativeRole: "general_administrator", managedEstablishmentId: null };
const initial = makeManagedRoute(), uploads = "/api/v1/files/uploads", endpoint = `/api/v1/routes/${initial.id}/gpx`, token = "a".repeat(43);
const result = { fileId: "51", kind: "gpx", originalName: "ruta.gpx", mimeType: "application/gpx+xml", sizeBytes: "3", width: null, height: null, associationProof: "opaque-gpx-proof" };
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
async function setup({ global = false, actor = global ? admin : manager, route = initial, handler, openGpx = true } = {}) {
  client = new QueryClient(); const state = { route: { ...route } }, context = global ? "/api/v1/admin/routes" : "/api/v1/establishments/7/routes";
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [] });
    const response = await handler?.(path, options, state); if (response) return response;
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path === context) { const { fullDescription, points, ...summary } = state.route; void fullDescription; void points; return Response.json({ items: [summary] }); }
    if (path === `${context}/${initial.id}`) return Response.json(state.route);
    if (path.endsWith("/images")) return Response.json({ items: [] });
    if (path === uploads) return Response.json(result, { status: 201 });
    if (path === endpoint && options.method === "PUT") { state.route.hasGpx = true; return Response.json(state.route); }
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [global ? "/admin/rutas" : "/gestion/establecimientos/7/rutas"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }, { timeout: 5000 }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  if (openGpx) await user.click(await screen.findByRole("button", { name: /^(Gestionar|Ver) GPX$/u }));
  if (openGpx) await screen.findByRole("region", { name: "Gestión del GPX" }); return { user, fetch, state, context };
}
function file(type = "application/gpx+xml", size = 3) { return new File([new Uint8Array(size)], "ruta.gpx", { type }); }
async function selectFile(value = file()) {
  const input = await screen.findByLabelText(/^(Adjuntar|Sustituir) archivo GPX$/u); fireEvent.change(input, { target: { files: [value] } }); return screen.getByRole("form", { name: "Adjuntar o sustituir GPX" });
}
const writes = fetch => fetch.mock.calls.filter(([path, options]) => path === endpoint && options.method === "PUT");
const editingControl = () => screen.getByLabelText("Nombre", { selector: "#edit-route-name" });
const galleryControl = () => screen.getByRole("button", { name: "Editar galería" });

it.each([false, true])("muestra el estado y habilita guardar solo para una selección válida (GPX previo=%s)", async hasGpx => {
  await setup({ route: { ...initial, hasGpx } });
  expect(screen.getByText(hasGpx ? "Archivo GPX asociado" : "No hay ningún archivo GPX asociado")).toBeVisible();
  expect(screen.getByRole("button", { name: hasGpx ? "Sustituir" : "Seleccionar archivo" })).toBeEnabled();
  const form = await selectFile(file("image/png"));
  expect(within(form).getByRole("button", { name: "Guardar" })).toBeDisabled();
  await selectFile();
  expect(within(form).getByText("Archivo seleccionado: ruta.gpx")).toBeVisible();
  expect(within(form).getByRole("button", { name: "Guardar" })).toBeEnabled();
});

it("conserva el borrador general al actualizar y cerrar el modal GPX", async () => {
  const { user, fetch } = await setup({ openGpx: false });
  const name = await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.clear(name); await user.type(name, "Borrador pendiente");
  await user.click(screen.getByRole("button", { name: "Gestionar GPX" }));
  const dialog = await screen.findByRole("dialog", { name: "Gestionar GPX" });
  fireEvent.submit(await selectFile()); await screen.findByText("GPX asociado correctamente. Estado actualizado.");
  await user.click(within(dialog).getByRole("button", { name: "Cerrar ventana" }));
  expect(name).toHaveValue("Borrador pendiente");
  expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
});

it.each([[false, false], [false, true], [true, false], [true, true]])("incorpora o sustituye con IF-30=%s y GPX previo=%s sin alterar otros datos", async (global, hasGpx) => {
  const { fetch, context, state } = await setup({ global, route: { ...initial, hasGpx } });
  const invalidations = vi.spyOn(client, "invalidateQueries"); fireEvent.submit(await selectFile());
  expect(await screen.findByText("GPX asociado correctamente. Estado actualizado.")).toBeVisible();
  const start = fetch.mock.calls.findIndex(([path]) => path === uploads), upload = fetch.mock.calls[start][1];
  expect(upload.body).toBeInstanceOf(FormData); expect([...upload.body.keys()]).toEqual(["file", "kind", "targetType", "targetId"]);
  expect(upload.body.get("kind")).toBe("gpx"); expect(upload.body.get("targetType")).toBe("route"); expect(upload.body.get("targetId")).toBe(initial.id);
  expect(upload.headers).not.toHaveProperty("Content-Type"); expect(upload.credentials).toBe("same-origin"); expect(upload.headers["X-CSRF-Token"]).toBe(token);
  expect(fetch.mock.calls.slice(start, start + 4).map(([path, options]) => [path, options.method ?? "GET"]))
    .toEqual([[uploads, "POST"], [`${context}/${initial.id}`, "GET"], [endpoint, "PUT"], [`${context}/${initial.id}`, "GET"]]);
  expect(writes(fetch)[0][1]).toMatchObject({ headers: { "X-CSRF-Token": token, "X-Association-Proof": result.associationProof, "Content-Type": "application/json" } });
  expect(JSON.parse(writes(fetch)[0][1].body)).toEqual({ fileId: result.fileId });
  expect(state.route).toEqual({ ...initial, hasGpx: true }); expect(document.body).not.toHaveTextContent(result.associationProof);
  expect(invalidations).toHaveBeenCalledWith({ queryKey: ["routes"] }); expect(invalidations).toHaveBeenCalledWith({ queryKey: ["activities"] });
  expect(fetch.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});

it.each(["", "application/xml", "text/xml"])("admite MIME %s conservando la validación real en el servidor", async type => {
  const { fetch } = await setup(); fireEvent.submit(await selectFile(file(type))); await screen.findByText("GPX asociado correctamente. Estado actualizado.");
  expect(fetch.mock.calls.find(([path]) => path === uploads)[1].body.get("file").type).toBe(type || "application/gpx+xml");
});

it.each([["image/png", 3], ["application/octet-stream", 3], ["application/gpx+xml", 0], ["application/gpx+xml", 4194305]])("rechaza formato o tamaño (%s, %i) antes de enviar", async (type, size) => {
  const { fetch } = await setup(); fireEvent.submit(await selectFile(file(type, size)));
  expect(await screen.findByRole("alert")).toHaveTextContent("Selecciona un archivo GPX no vacío de hasta 4 MiB");
  expect(fetch.mock.calls.some(([path]) => path === uploads || path === "/api/v1/auth/csrf")).toBe(false);
});

it.each([false, true])("bloquea doble envío, imágenes, edición y navegación durante la operación (IF-30=%s)", async global => {
  let finish; const { fetch, user } = await setup({ global, handler: path => path === uploads ? new Promise(resolve => { finish = resolve; }) : null });
  const form = await selectFile(); fireEvent.submit(form); fireEvent.submit(form); await waitFor(() => expect(finish).toBeTypeOf("function"));
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
  expect(galleryControl()).toBeDisabled(); expect(editingControl(global)).toBeDisabled();
  const nav = screen.getByRole("navigation", { name: global ? "Navegación de administración general" : "Gestión del establecimiento" });
  await user.click(within(nav).getByRole("link", { name: global ? "Merchandising" : "Información" }));
  const dialog = await screen.findByRole("alertdialog"); expect(within(dialog).getByRole("heading")).toHaveTextContent("Operación GPX pendiente");
  expect(within(dialog).getByRole("button", { name: "Descartar y salir" })).toBeDisabled();
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  await act(async () => finish(problem(422))); expect(await screen.findByRole("alert")).toHaveTextContent("GPX ha sido rechazado");
  expect(galleryControl()).toBeEnabled(); expect(writes(fetch)).toHaveLength(0);
});

it.each([false, true])("consulta una asociación incierta sin repetirla ni afirmar la versión persistida (IF-30=%s)", async global => {
  const { fetch, user } = await setup({ global, route: { ...initial, hasGpx: true }, handler: (path, options) => path === endpoint && options.method === "PUT" ? problem(503) : null });
  fireEvent.submit(await selectFile()); expect(await screen.findByRole("alert")).toHaveTextContent("no está completada o confirmada");
  expect(editingControl(global)).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Consultar estado del GPX" }));
  expect(await screen.findByText(/la consulta no identifica el archivo ni confirma una sustitución incierta/u)).toBeVisible();
  expect(editingControl(global)).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Continuar tras revisar el estado" }));
  expect(editingControl(global)).toBeEnabled(); expect(writes(fetch)).toHaveLength(1);
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
});

it("mantiene el bloqueo ante error de recuperación y después permite consultar sin reenvíos", async () => {
  let fail = false; const { user, fetch } = await setup({ handler: (path, options) => {
    if (path === endpoint && options.method === "PUT") { fail = true; return problem(503); }
    if (fail && path.endsWith(`/routes/${initial.id}`)) return problem(503);
  } });
  fireEvent.submit(await selectFile()); await user.click(await screen.findByRole("button", { name: "Consultar estado del GPX" }));
  expect(await screen.findByText("No se ha podido consultar el estado del GPX. Inténtalo de nuevo.")).toBeVisible();
  expect(editingControl(false)).toBeDisabled(); fail = false;
  await user.click(screen.getByRole("button", { name: "Consultar estado del GPX" })); await screen.findByRole("button", { name: "Continuar tras revisar el estado" });
  expect(writes(fetch)).toHaveLength(1); expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
});

it("respeta un rechazo 409 por protección y conserva el GPX existente", async () => {
  const { state, fetch } = await setup({ route: { ...initial, hasGpx: true }, handler: (path, options) => path === endpoint && options.method === "PUT" ? problem(409) : null });
  fireEvent.submit(await selectFile()); expect(await screen.findByRole("alert")).toHaveTextContent("protegida por reservas confirmadas");
  expect(state.route.hasGpx).toBe(true); expect(writes(fetch)).toHaveLength(1); expect(screen.getByLabelText("Sustituir archivo GPX")).toBeDisabled();
});

it.each(["responsibility", "gpx"])("no reemplaza silenciosamente si cambia %s durante la carga", async change => {
  const { fetch, user } = await setup({ handler: (path, options, state) => {
    if (path === uploads) { if (change === "gpx") state.route.hasGpx = true; else { state.route.responsibleEstablishmentId = null; state.route.publicationStatus = "published"; } }
  } });
  fireEvent.submit(await selectFile()); expect(await screen.findByRole("alert")).toHaveTextContent("El GPX subido no se ha asociado");
  expect(writes(fetch)).toHaveLength(0); await user.click(screen.getByRole("button", { name: "Consultar estado del GPX" }));
  await user.click(await screen.findByRole("button", { name: "Continuar tras revisar el estado" }));
  if (change === "responsibility") expect(screen.queryByRole("form", { name: "Adjuntar o sustituir GPX" })).not.toBeInTheDocument();
});

it.each([401, 403])("gestiona sesión o permiso perdido (%i) sin mostrar comprobantes", async status => {
  await setup({ handler: (path, options) => path === endpoint && options.method === "PUT" ? problem(status) : null });
  fireEvent.submit(await selectFile());
  if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
  else await waitFor(() => expect(screen.queryByRole("form", { name: "Adjuntar o sustituir GPX" })).not.toBeInTheDocument());
  expect(document.body).not.toHaveTextContent(result.associationProof);
});

it.each([manager, admin])("no ofrece edición local de una ruta transferida a %s", async actor => {
  const view = await setup({ actor, route: { ...initial, responsibleEstablishmentId: null, publicationStatus: "withdrawn" } });
  expect(screen.queryByRole("form", { name: "Adjuntar o sustituir GPX" })).not.toBeInTheDocument();
  expect(view.fetch.mock.calls.some(([path]) => path === uploads)).toBe(false);
});

it("cancela la intención de subir cuando cambia la sesión durante CSRF", async () => {
  let finish; const { fetch } = await setup({ handler: path => path === "/api/v1/auth/csrf" ? new Promise(resolve => { finish = resolve; }) : null });
  fireEvent.submit(await selectFile()); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { await replaceSession(client, anonymousSession); }); await act(async () => finish(Response.json({ csrfToken: token })));
  expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false);
});

it("desactiva GPX al editar y durante la confirmación de publicación", async () => {
  const { user } = await setup({ global: true, openGpx: false });
  const name = screen.getByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.type(name, " cambio");
  expect(screen.getByRole("button", { name: "Publicar" })).toBeDisabled();
  await user.clear(name); await user.type(name, initial.name);
  await user.click(screen.getByRole("button", { name: "Publicar" }));
  expect(screen.getByRole("dialog", { name: "Confirmar publicación" })).toBeVisible();
  expect(galleryControl()).toBeDisabled();
  expect(screen.getByRole("button", { name: "Gestionar GPX" })).toBeDisabled();
});

it("admite exactamente 4 MiB", async () => {
  await setup(); fireEvent.submit(await selectFile(file("application/gpx+xml", 4194304)));
  expect(await screen.findByText("GPX asociado correctamente. Estado actualizado.")).toBeVisible();
});

it.each(["upload", "association"])("recupera una respuesta %s incompatible sin repetir la operación", async stage => {
  const { fetch, user } = await setup({ handler: (path, options) => stage === "upload" && path === uploads ? Response.json({ ...result, width: 1 }, { status: 201 })
    : stage === "association" && path === endpoint && options.method === "PUT" ? Response.json({ unexpected: "private-marker" }) : null });
  fireEvent.submit(await selectFile()); expect(await screen.findByRole("alert")).toHaveTextContent("no está completada o confirmada");
  await user.click(screen.getByRole("button", { name: "Consultar estado del GPX" })); await screen.findByRole("button", { name: "Continuar tras revisar el estado" });
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1); expect(writes(fetch)).toHaveLength(stage === "upload" ? 0 : 1);
  expect(document.body).not.toHaveTextContent("private-marker");
});
