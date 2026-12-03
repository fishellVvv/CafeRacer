import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { anonymousSession, replaceSession } from "../../auth/session.js";
import { galleryKey } from "../../../components/ManagedImageGallery/gallery.js";

const manager = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { id: "9", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const local = { id: "9007199254740993", name: "Ruta de prueba", difficulty: "easy", routeType: "linear", shortDescription: null,
  geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, offroadPercentage: null, hasGpx: false,
  publicationStatus: "unpublished", originEstablishmentId: "7", responsibleEstablishmentId: "7", fullDescription: null,
  points: [{ id: "11", sortOrder: 1, role: "departure", name: "Inicio", latitude: 40, longitude: -3, establishmentId: null },
    { id: "12", sortOrder: 2, role: "arrival", name: "Fin", latitude: 41, longitude: -4, establishmentId: null }] };
const initial = [{ fileId: "9007199254740994", isPrimary: true, sortOrder: 3 }, { fileId: "10", isPrimary: false, sortOrder: 8 }];
const uploadResult = { fileId: "9007199254740995", kind: "image", originalName: "ruta.webp", mimeType: "image/webp", sizeBytes: "3",
  width: 640, height: 480, associationProof: "opaque-route-proof" };
const base = `/api/v1/routes/${local.id}/images`, uploads = "/api/v1/files/uploads", token = "a".repeat(43);
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
function setup({ global = false, actor = global ? admin : manager, route = local, images = initial, handler } = {}) {
  client = new QueryClient(); const state = { route: { ...route }, images: images.map(image => ({ ...image })) };
  const context = global ? "/api/v1/admin/routes" : "/api/v1/establishments/7/routes";
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [] });
    const response = await handler?.(path, options, state); if (response) return response;
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path === context) {
      const { fullDescription, points, ...summary } = state.route;
      void fullDescription; void points; return Response.json({ items: [summary] });
    }
    if (path === `${context}/${local.id}`) return Response.json(state.route);
    if (path === uploads) return Response.json(uploadResult, { status: 201 });
    if (path === base) {
      if (options.method === "PUT") state.images = JSON.parse(options.body).images.map(({ fileId, isPrimary, sortOrder }) => ({ fileId, isPrimary, sortOrder }));
      return Response.json({ items: state.images });
    }
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [global ? "/admin/rutas" : "/gestion/establecimientos/7/rutas"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return { fetch, state, context };
}
const puts = fetch => fetch.mock.calls.filter(([path, options]) => path === base && options.method === "PUT");
const payload = fetch => JSON.parse(puts(fetch).at(-1)[1].body).images;
async function open() {
  await userEvent.setup().click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
  await screen.findByLabelText("Nombre", { selector: "#edit-route-name" });
}
const editor = () => within(screen.getByRole("dialog", { name: "Editar galería" }));
const save = user => user.click(editor().getByRole("button", { name: "Guardar", exact: true }));
async function openGallery() {
  if (!screen.queryByRole("dialog", { name: "Editar galería" })) {
    await userEvent.setup().click(await screen.findByRole("button", { name: "Editar galería" }));
  }
}
async function submitFile(image = new File(["abc"], "ruta.webp", { type: "image/webp" })) {
  await openGallery();
  const input = await screen.findByLabelText("Nuevas imágenes"); await waitFor(() => expect(input).toBeEnabled());
  fireEvent.change(input, { target: { files: [image] } });
  await save(userEvent.setup());
}
const updated = async () => expect(await screen.findByText("Galería actualizada correctamente.")).toBeVisible();

it.each([false, true])("consulta y sube imágenes con el ámbito de IF-30=%s", async global => {
  const { fetch, context } = setup({ global, route: global ? { ...local, originEstablishmentId: null, responsibleEstablishmentId: null } : local });
  await open();
  await openGallery();
  const gallery = await editor().findByRole("list", { name: "Miniaturas de la ruta" });
  expect([...gallery.querySelectorAll("img")].map(image => image.getAttribute("src"))).toEqual(initial.map(image =>
    `/api/v1/images/${image.fileId}/content?resourceType=route&resourceId=${local.id}&variant=thumbnail`));
  expect(editor().getByRole("img", { name: /Imagen principal de la ruta/u })).toBeVisible();
  await submitFile(); await updated();
  const start = fetch.mock.calls.findIndex(([path]) => path === uploads), upload = fetch.mock.calls[start][1];
  expect(upload.body).toBeInstanceOf(FormData); expect(upload.headers).not.toHaveProperty("Content-Type");
  expect(upload).toMatchObject({ credentials: "same-origin", headers: { "X-CSRF-Token": token } });
  expect(upload.body.get("targetType")).toBe("route"); expect(upload.body.get("targetId")).toBe(local.id);
  expect(upload.body.get("kind")).toBe("image");
  expect(fetch.mock.calls.slice(start, start + 5).map(([path, options]) => [path, options.method ?? "GET"]))
    .toEqual([[uploads, "POST"], [`${context}/${local.id}`, "GET"], [base, "GET"], [base, "PUT"], [base, "GET"]]);
  expect(payload(fetch)).toEqual([...initial, { fileId: uploadResult.fileId, associationProof: uploadResult.associationProof, isPrimary: false, sortOrder: 9 }]);
  expect(puts(fetch)[0][1]).toMatchObject({ credentials: "same-origin", headers: { "X-CSRF-Token": token } });
  expect(editor().getByRole("button", { name: "Imagen 3" })).toBeVisible();
  expect(document.body).not.toHaveTextContent(uploadResult.associationProof);
});

it("cambia y retira la principal, reordena y desvincula conservando el array completo", async () => {
  const { fetch } = setup(), user = userEvent.setup(); await open();
  await openGallery();
  await user.click(await editor().findByRole("button", { name: "Imagen 2" }));
  await user.click(editor().getByRole("button", { name: "Establecer como principal" }));
  await user.click(editor().getByRole("button", { name: "Adelantar imagen" }));
  expect(editor().getByRole("button", { name: "Imagen 1 principal" })).toHaveAttribute("aria-pressed", "true");
  await user.click(editor().getByRole("button", { name: "Quitar principal" }));
  await user.click(editor().getByRole("button", { name: "Imagen 2" }));
  await user.click(editor().getByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  expect(puts(fetch)).toHaveLength(0);
  await save(user); await updated();
  expect(payload(fetch)).toEqual([{ ...initial[1], sortOrder: 3 }]);
  expect(fetch.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});

it.each(["published", "withdrawn", "unpublished"])("el antiguo gestor no modifica una ruta central %s", async publicationStatus => {
  const { fetch } = setup({ route: { ...local, publicationStatus, responsibleEstablishmentId: null } }); await open();
  expect(await screen.findByText("Administración central")).toBeVisible();
  expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Desvincular|Establecer como principal|Quitar principal/u })).not.toBeInTheDocument();
  if (publicationStatus === "published") { await userEvent.setup().click(screen.getByRole("button", { name: "Ver galería" })); expect(await screen.findByRole("img", { name: /Imagen principal de la ruta/u })).toBeVisible(); }
  else { expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(fetch.mock.calls.some(([path]) => path === base)).toBe(false); }
});

it("el administrador consulta en IF-22 y administra en IF-30", async () => {
  const { fetch } = setup({ actor: admin }); const user = userEvent.setup();
  await open(); await user.click(await screen.findByRole("button", { name: "Ver galería" }));
  const gallery = within(screen.getByRole("dialog", { name: "Ver galería" }));
  expect(await gallery.findByRole("img", { name: /Imagen principal de la ruta/u })).toBeVisible();
  await user.click(gallery.getByRole("button", { name: "Imagen 2" }));
  expect(gallery.getByRole("img", { name: /Imagen 2 de la ruta/u })).toBeVisible();
  expect(gallery.queryByRole("button", { name: /Guardar|Añadir imágenes|Desvincular/u })).not.toBeInTheDocument();
  expect(gallery.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument();
  expect(puts(fetch)).toHaveLength(0);
});

it.each(["published", "withdrawn"])("revalida responsabilidad después de subir y respeta la visibilidad %s", async publicationStatus => {
  const { fetch } = setup({ handler: (path, options, state) => {
    if (path === uploads) { state.route = { ...state.route, responsibleEstablishmentId: null, publicationStatus }; return Response.json(uploadResult, { status: 201 }); }
  } });
  await open(); await submitFile();
  await screen.findByText("Administración central"); expect(puts(fetch)).toHaveLength(0);
  if (publicationStatus === "published") expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Nombre", { selector: "#edit-route-name" })).toBeDisabled();
  if (publicationStatus === "withdrawn") expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it.each([false, true])("recupera un PUT incierto sin repetirlo ni permitir cambios de ruta en IF-30=%s", async global => {
  const { fetch } = setup({ global, handler: (path, options, state) => {
    if (path === base && options.method === "PUT") { state.images = state.images.filter(image => image.fileId !== initial[0].fileId); return problem(503); }
  } }), user = userEvent.setup(); await open();
  await openGallery();
  await user.click(await editor().findByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  await save(user);
  await screen.findByText(/No se ha podido confirmar el guardado/u);
  expect(screen.getByRole("button", { name: "Ver ruta Ruta de prueba" })).toBeDisabled();
  expect(screen.getByLabelText("Nombre", { selector: "#edit-route-name" })).toBeDisabled();
  if (global) expect(screen.getByRole("button", { name: "Publicar" })).toBeDisabled();
  await act(async () => { await router.navigate(global ? "/admin/establecimientos" : "/gestion/establecimientos/7/informacion"); });
  const dialog = await screen.findByRole("alertdialog"); expect(screen.getAllByRole("alertdialog")).toHaveLength(1);
  expect(within(dialog).getByRole("button", { name: "Descartar y salir" })).toBeDisabled();
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  await user.click(screen.getByRole("button", { name: "Consultar estado de las imágenes" }));
  await updated(); expect(puts(fetch)).toHaveLength(1);
  expect(screen.getAllByRole("img")).toHaveLength(1); expect(screen.getByRole("button", { name: "Ver ruta Ruta de prueba" })).toBeEnabled();
});

it("recupera un error de lectura y presenta una galería vacía", async () => {
  let fail = true; setup({ images: [], handler: path => path === base && fail ? problem(503) : null }); await open(); await openGallery();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar las imágenes"); fail = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar galería" }));
  expect(await screen.findByText("No hay imágenes asociadas.")).toBeVisible(); expect(document.body).not.toHaveTextContent("private-marker");
});

it("permite recuperar una revalidación de responsabilidad fallida tras la subida", async () => {
  let reads = 0;
  const { fetch } = setup({ handler: path => path === `/api/v1/establishments/7/routes/${local.id}` && ++reads === 3 ? problem(503) : null });
  await open(); await submitFile();
  expect(await screen.findByText(/Se conservan el borrador/u)).toBeVisible();
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1); expect(puts(fetch)).toHaveLength(0);
  await save(userEvent.setup()); await updated();
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1); expect(puts(fetch)).toHaveLength(1);
});

it.each([false, true])("desactiva la galería durante una creación de ruta pendiente en IF-30=%s", async global => {
  let finish;
  setup({ global, handler: (path, options) => path === (global ? "/api/v1/admin/routes" : "/api/v1/establishments/7/routes") && options.method === "POST"
    ? new Promise(resolve => { finish = resolve; }) : null });
  if (!global) {
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Crear nuevo" }));
    await user.type(screen.getByLabelText("Nombre", { selector: "#route-name" }), "Nueva ruta");
    await user.selectOptions(screen.getByLabelText("Dificultad"), "easy"); await user.selectOptions(screen.getByLabelText("Tipo de recorrido"), "linear");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(finish).toBeTypeOf("function"));
    expect(screen.getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
    await act(async () => finish(problem(422)));
    return;
  }
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Crear ruta", exact: true }));
  await user.type(screen.getByLabelText("Nombre", { selector: "#route-name" }), "Nueva ruta");
  await user.selectOptions(screen.getByLabelText("Dificultad"), "easy"); await user.selectOptions(screen.getByLabelText("Tipo de recorrido"), "linear");
  await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  expect(screen.getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Editar galería" })).not.toBeInTheDocument();
  await act(async () => finish(problem(422)));
  await waitFor(() => expect(screen.getByRole("button", { name: "Cerrar ventana" })).toBeEnabled());
});

it.each([401, 403])("retira las imágenes y los controles tras un rechazo %i", async status => {
  setup({ handler: (path, options) => path === base && options.method === "PUT" ? problem(status) : null }); await open();
  await openGallery();
  await userEvent.setup().click(await editor().findByRole("button", { name: "Desvincular imagen" }));
  await userEvent.setup().click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  await save(userEvent.setup());
  if (status === 401) expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument();
});

it("valida los archivos sin iniciar la subida", async () => {
  const { fetch } = setup(); await open();
  await submitFile(new File(["x"], "ruta.svg", { type: "image/svg+xml" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Selecciona una imagen JPEG, PNG o WebP");
  expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false); expect(puts(fetch)).toHaveLength(0);
});

it("conserva el borrador de datos al actualizar y cerrar la galería", async () => {
  const { fetch } = setup(); const user = userEvent.setup(); await open();
  const name = screen.getByLabelText("Nombre", { selector: "#edit-route-name" });
  await user.clear(name); await user.type(name, "Borrador pendiente");
  await openGallery();
  await submitFile(); await updated();
  const gallery = await screen.findByRole("dialog", { name: "Editar galería" });
  await user.click(within(gallery).getByRole("button", { name: "Cerrar ventana" }));
  expect(name).toHaveValue("Borrador pendiente");
  expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
});

it("descarta la subida pendiente al cambiar la sesión", async () => {
  let finish; const { fetch } = setup({ handler: path => path === "/api/v1/auth/csrf" ? new Promise(resolve => { finish = resolve; }) : null }); await open();
  await submitFile(); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { await replaceSession(client, anonymousSession); });
  await act(async () => finish(Response.json({ csrfToken: token })));
  await waitFor(() => expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument());
  expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false); expect(client.getQueryData(galleryKey("route", manager.id, local.id))).toBeUndefined();
});
