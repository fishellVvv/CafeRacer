import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../../app/App/routeElements.jsx";
import { anonymousSession, replaceSession } from "../../../auth/session.js";
import { galleryKey } from "../../../../components/ManagedImageGallery/gallery.js";

const manager = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { id: "9", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const base = "/api/v1/establishments/7/images", uploads = "/api/v1/files/uploads", token = "a".repeat(43);
const initial = [{ fileId: "9007199254740993", isPrimary: false, sortOrder: 2 }, { fileId: "9", isPrimary: true, sortOrder: 8 },
  { fileId: "10", isPrimary: false, sortOrder: 21 }];
const info = { tradeName: "Local", openingHours: "Lunes", contactPhone: null, contactEmail: null, operationalNotices: null, services: [] };
const uploaded = { fileId: "9007199254740995", kind: "image", originalName: "prueba.png", mimeType: "image/webp", sizeBytes: "3",
  width: 640, height: 480, associationProof: "opaque-association-proof" };
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
function setup(handler, actor = manager, images = initial) {
  client = new QueryClient(); let stored = images.map(image => ({ ...image }));
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    const response = await handler?.(path, options); if (response) return response;
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path.endsWith("/operational-info")) return Response.json(info);
    if (path === uploads) return Response.json(uploaded, { status: 201 });
    if (path === base) {
      if (options.method === "PUT") stored = JSON.parse(options.body).images.map(({ fileId, isPrimary, sortOrder }) => ({ fileId, isPrimary, sortOrder }));
      return Response.json({ items: stored });
    }
    if (path === "/api/v1/establishments/9/images") return Response.json({ items: [] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/gestion/establecimientos/7/informacion"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return fetch;
}
const writes = fetch => fetch.mock.calls.filter(([path, options]) => path === base && options.method === "PUT");
const payload = fetch => JSON.parse(writes(fetch).at(-1)[1].body).images;
const file = (type = "image/png", size = 3) => new File([new Uint8Array(size)], "prueba.png", { type });
async function openGallery() { await userEvent.setup().click(await screen.findByRole("button", { name: "Editar galería" })); }
async function selectFile(image = file()) {
  if (!screen.queryByRole("dialog", { name: "Editar galería" })) {
    await openGallery();
  }
  const input = await screen.findByLabelText("Nuevas imágenes");
  await waitFor(() => expect(input).toBeEnabled());
  fireEvent.change(input, { target: { files: [image] } }); return editor().getByRole("button", { name: "Guardar", exact: true });
}
const editor = () => within(screen.getByRole("dialog", { name: "Editar galería" }));
const save = user => user.click(editor().getByRole("button", { name: "Guardar", exact: true }));
async function updated() { expect(await screen.findByText("Galería actualizada correctamente.")).toBeVisible(); }

it("muestra carga y galería vacía sin exigir principal", async () => {
  let finish; setup(path => path === base ? new Promise(resolve => { finish = resolve; }) : null, manager, []);
  await openGallery();
  expect(await screen.findByText("Cargando imágenes…")).toBeVisible();
  expect(screen.getByLabelText("Nuevas imágenes")).toBeDisabled();
  await act(async () => finish(Response.json({ items: [] })));
  expect(await screen.findByText("No hay imágenes asociadas.")).toBeVisible();
  expect(screen.getByLabelText("Nuevas imágenes")).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
});

it("visualiza asociaciones ordenadas con URL contextual, principal y alternativa ante fallo", async () => {
  setup(); await openGallery(); const dialog = within(screen.getByRole("dialog", { name: "Editar galería" }));
  const image = await dialog.findByRole("img", { name: "Imagen 1 del establecimiento 7" });
  expect(image).toHaveAttribute("src", `/api/v1/images/${initial[0].fileId}/content?resourceType=establishment&resourceId=7`);
  expect(dialog.getByRole("button", { name: "Adelantar imagen" })).toBeDisabled();
  fireEvent.error(image); expect(dialog.getByRole("img", { name: "Imagen 1 del establecimiento 7. Fotografía no disponible" })).toBeVisible();
  await userEvent.setup().click(dialog.getByRole("button", { name: "Imagen 2 principal" }));
  expect(dialog.getByRole("img", { name: "Imagen principal del establecimiento 7" })).toHaveAttribute("src", `/api/v1/images/${initial[1].fileId}/content?resourceType=establishment&resourceId=7`);
  await userEvent.setup().click(dialog.getByRole("button", { name: "Imagen 3" }));
  expect(dialog.getByRole("img", { name: "Imagen 3 del establecimiento 7" })).toHaveAttribute("src", `/api/v1/images/${initial[2].fileId}/content?resourceType=establishment&resourceId=7`);
  expect(dialog.getByRole("button", { name: "Retrasar imagen" })).toBeDisabled();
});

it.each([manager, admin])("sube y asocia conservando las imágenes para $administrativeRole", async actor => {
  const fetch = setup(null, actor), invalidations = vi.spyOn(client, "invalidateQueries");
  const user = userEvent.setup(); await user.type(await screen.findByLabelText("Correo electrónico"), "pendiente@example.com");
  const form = await selectFile();
  fireEvent.click(form); await updated();
  const uploadIndex = fetch.mock.calls.findIndex(([path]) => path === uploads), upload = fetch.mock.calls[uploadIndex][1];
  expect(upload).toMatchObject({ method: "POST", credentials: "same-origin", headers: { "X-CSRF-Token": token } });
  expect(upload.headers).not.toHaveProperty("Content-Type"); expect(upload.body).toBeInstanceOf(FormData);
  expect([...upload.body.keys()]).toEqual(["file", "kind", "targetType", "targetId"]);
  expect(upload.body.get("kind")).toBe("image"); expect(upload.body.get("targetType")).toBe("establishment"); expect(upload.body.get("targetId")).toBe("7");
  expect(upload.body.get("file").name).toBe("prueba.png");
  expect(fetch.mock.calls.slice(uploadIndex, uploadIndex + 4).map(([path, options]) => [path, options.method ?? "GET"]))
    .toEqual([[uploads, "POST"], [base, "GET"], [base, "PUT"], [base, "GET"]]);
  expect(writes(fetch)[0][1]).toMatchObject({ credentials: "same-origin", headers: { "X-CSRF-Token": token, "Content-Type": "application/json" } });
  expect(payload(fetch)).toEqual([...initial, { fileId: uploaded.fileId, associationProof: uploaded.associationProof, isPrimary: false, sortOrder: 22 }]);
  expect(client.getQueryData(galleryKey("establishment", actor.id, "7"))).toHaveLength(4); expect(screen.getByLabelText("Correo electrónico")).toHaveValue("pendiente@example.com");
  expect(invalidations).toHaveBeenCalledWith({ queryKey: ["establishments"] });
  expect(document.body).not.toHaveTextContent(uploaded.associationProof);
});

it("cambia y quita la principal sin alterar posiciones ni exigir otra principal", async () => {
  const fetch = setup(), user = userEvent.setup();
  await openGallery();
  await user.click(await editor().findByRole("button", { name: "Establecer como principal" }));
  await save(user); await updated();
  expect(payload(fetch)).toEqual(initial.map((image, index) => ({ ...image, isPrimary: index === 0 })));
  await user.click(editor().getByRole("button", { name: "Quitar principal" }));
  await save(user);
  await waitFor(() => expect(writes(fetch)).toHaveLength(2));
  expect(payload(fetch).every(image => !image.isPrimary)).toBe(true);
});

it("reordena intercambiando posiciones y desvincula hasta dejar vacía la galería", async () => {
  const fetch = setup(), user = userEvent.setup();
  await openGallery();
  await user.click(await editor().findByRole("button", { name: "Imagen 2 principal" }));
  await user.click(editor().getByRole("button", { name: "Adelantar imagen" }));
  expect(editor().getByRole("button", { name: "Imagen 1 principal" })).toHaveAttribute("aria-pressed", "true");
  await save(user); await updated();
  expect(payload(fetch)).toEqual([{ ...initial[1], sortOrder: 2 }, { ...initial[0], sortOrder: 8 }, initial[2]]);
  await user.click(editor().getByRole("button", { name: "Imagen 1 principal" }));
  await user.click(editor().getByRole("button", { name: "Retrasar imagen" }));
  expect(editor().getByRole("button", { name: "Imagen 2 principal" })).toHaveAttribute("aria-pressed", "true");
  for (let count = 0; count < 3; count++) {
    await user.click(editor().getByRole("button", { name: "Desvincular imagen" }));
    await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  }
  expect(editor().getByText("No hay imágenes asociadas.")).toBeVisible();
  expect(writes(fetch)).toHaveLength(1);
  await save(user);
  await waitFor(() => expect(writes(fetch)).toHaveLength(2));
  expect(payload(fetch)).toEqual([]);
  expect(fetch.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});

it.each([["image/gif", 3], ["image/svg+xml", 3], ["image/png", 4194305], ["image/png", 0]])("rechaza archivo %s de %i bytes sin escribir", async (type, size) => {
  const fetch = setup(), form = await selectFile(file(type, size)); fireEvent.click(form);
  expect(await screen.findByRole("alert")).toHaveTextContent("Selecciona una imagen JPEG, PNG o WebP no vacía de hasta 4 MiB");
  expect(fetch.mock.calls.some(([path]) => path === uploads || path === "/api/v1/auth/csrf")).toBe(false); expect(writes(fetch)).toHaveLength(0);
});

it.each(["image/jpeg", "image/png", "image/webp"])("acepta %s en el límite de 4 MiB y evita envíos simultáneos", async type => {
  let finish; const fetch = setup(path => path === uploads ? new Promise(resolve => { finish = resolve; }) : null);
  const form = await selectFile(file(type, 4194304)); fireEvent.click(form); fireEvent.click(form);
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  expect(screen.getByLabelText("Nuevas imágenes")).toBeDisabled(); expect(editor().getByRole("button", { name: "Procesando...", exact: true })).toBeDisabled();
  await act(async () => finish(problem(422)));
  expect(await screen.findByRole("alert")).toHaveTextContent("La imagen ha sido rechazada");
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1); expect(writes(fetch)).toHaveLength(0);
});

it("recupera errores de consulta sin mostrar datos privados", async () => {
  let fail = true; setup(path => path === base && fail ? problem(503) : null);
  await openGallery();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar las imágenes");
  expect(document.body).not.toHaveTextContent("private-marker"); fail = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar galería" }));
  expect(await screen.findByRole("img", { name: "Imagen 1 del establecimiento 7" })).toBeVisible();
});

it.each([
  [{ ...initial[0], storageLocator: "private-marker" }], [initial[0], initial[0]],
  [initial[1], initial[0]], initial.map(image => ({ ...image, isPrimary: true })),
].map(items => ({ items })))("rechaza una galería inconsistente o con campos privados", async ({ items }) => {
  setup(path => path === base ? Response.json({ items }) : null);
  await openGallery();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar las imágenes");
  expect(document.body).not.toHaveTextContent("private-marker"); expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it.each(["upload", "put", "invalid-response", "refresh"])("consulta tras un resultado incierto de %s sin repetir escrituras", async failure => {
  let reads = 0, stored = initial;
  const fetch = setup((path, options) => {
    if (path === uploads && failure === "upload") return problem(503);
    if (path === base && options.method === "PUT") {
      stored = JSON.parse(options.body).images.map(({ fileId, isPrimary, sortOrder }) => ({ fileId, isPrimary, sortOrder }));
      return failure === "put" ? problem(503) : failure === "invalid-response" ? Response.json({ items: [], private: true }) : Response.json({ items: stored });
    }
    if (path === base) { reads++; return failure === "refresh" && reads === 4 ? problem(503) : Response.json({ items: stored }); }
  });
  fireEvent.click(await selectFile());
  const user = userEvent.setup();
  if (failure === "upload") {
    expect(await screen.findByText(/No se ha podido confirmar la subida/u)).toBeVisible();
    expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
    await user.click(editor().getByRole("button", { name: "Descartar imagen" }));
    await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
    expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
    expect(writes(fetch)).toHaveLength(0);
    return;
  }
  expect(await screen.findByText(/No se ha podido confirmar el guardado/u)).toBeVisible();
  const count = writes(fetch).length; expect(screen.getByLabelText("Nuevas imágenes")).toBeDisabled(); await act(async () => { await router.navigate("/gestion/establecimientos/7/eventos"); });
  const dialog = await screen.findByRole("alertdialog", { name: "Operación de imágenes pendiente" });
  await user.click(within(dialog).getByRole("button", { name: "Continuar aquí" }));
  await user.click(screen.getByRole("button", { name: "Consultar estado de las imágenes" }));
  expect(await screen.findByText("Galería actualizada correctamente.")).toBeVisible(); expect(screen.getByLabelText("Nuevas imágenes")).toBeEnabled();
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1); expect(writes(fetch)).toHaveLength(count);
});

it("recupera un rechazo de escritura sin repetirlo", async () => {
  const fetch = setup((path, options) => path === base && options.method === "PUT" ? problem(422) : null), user = userEvent.setup();
  await openGallery();
  await user.click(await screen.findByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  await save(user);
  expect(await screen.findByText(/Se conservan el borrador/u)).toBeVisible();
  expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeEnabled(); expect(writes(fetch)).toHaveLength(1);
  expect(client.getQueryData(galleryKey("establishment", manager.id, "7"))).toHaveLength(3);
});

it("mantiene bloqueadas las escrituras si falla la consulta de recuperación", async () => {
  let reads = 0;
  const fetch = setup((path, options) => path === base && options.method === "PUT" ? problem(503)
    : path === base && ++reads === 3 ? problem(503) : null), user = userEvent.setup();
  await openGallery();
  await user.click(await screen.findByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  await save(user);
  await user.click(await screen.findByRole("button", { name: "Consultar estado de las imágenes" }));
  expect(await screen.findByText("No se ha podido consultar la galería. Inténtalo de nuevo.")).toBeVisible();
  expect(screen.getByLabelText("Nuevas imágenes")).toBeDisabled();
  expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Consultar estado de las imágenes" }));
  expect(await screen.findByText(/Galería consultada/u)).toBeVisible(); expect(writes(fetch)).toHaveLength(1);
});

it("no reemplaza una asociación aparecida durante la subida", async () => {
  let changed = false;
  const fetch = setup(path => {
    if (path === uploads) { changed = true; return Response.json(uploaded, { status: 201 }); }
    if (path === base && changed) return Response.json({ items: [...initial, { fileId: "99", isPrimary: false, sortOrder: 25 }] });
  });
  fireEvent.click(await selectFile()); expect(await screen.findByRole("alert")).toHaveTextContent("La galería ha cambiado");
  expect(writes(fetch)).toHaveLength(0);
  expect(client.getQueryData(galleryKey("establishment", manager.id, "7"))).toHaveLength(4);
});

it.each([[401, "upload"], [403, "upload"], [401, "put"], [403, "put"]])("retira el acceso tras %i en %s", async (status, stage) => {
  const fetch = setup((path, options) => path === uploads && stage === "upload" || path === base && options.method === "PUT" && stage === "put" ? problem(status) : null);
  fireEvent.click(await selectFile());
  if (status === 401) expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
});

it("aborta la intención si cambia la sesión mientras se obtiene CSRF", async () => {
  let finish; const fetch = setup(path => path === "/api/v1/auth/csrf" ? new Promise(resolve => { finish = resolve; }) : null);
  fireEvent.click(await selectFile()); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { await replaceSession(client, anonymousSession); });
  await act(async () => finish(Response.json({ csrfToken: token })));
  await waitFor(() => expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument()); expect(client.getQueryData(galleryKey("establishment", manager.id, "7"))).toBeUndefined();
  expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false); expect(writes(fetch)).toHaveLength(0);
});

it("separa establecimientos y descarta una respuesta tardía del contexto anterior", async () => {
  let finish; setup(path => path === base ? new Promise(resolve => { finish = resolve; }) : null, admin);
  await openGallery();
  await screen.findByText("Cargando imágenes…");
  await act(async () => { await router.navigate("/gestion/establecimientos/9/informacion"); });
  await openGallery();
  expect(await screen.findByText("No hay imágenes asociadas.")).toBeVisible();
  await act(async () => finish(Response.json({ items: initial })));
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(client.getQueryData(galleryKey("establishment", admin.id, "7"))).toBeUndefined();
});


it.each([422, 503])("conserva una carga confirmada tras un fallo parcial %i", async status => {
  const calls = [];
  const second = { ...uploaded, fileId: "73", originalName: "segunda.png", associationProof: "second-proof" };
  const fetch = setup((path, options) => {
    if (path !== uploads) return;
    const name = options.body.get("file").name;
    calls.push(name);
    if (name === "prueba.png") return Response.json(uploaded, { status: 201 });
    return calls.length === 2 ? problem(status) : Response.json(second, { status: 201 });
  });
  const user = userEvent.setup();
  await openGallery();
  const input = screen.getByLabelText("Nuevas imágenes");
  await waitFor(() => expect(input).toBeEnabled());
  expect(input).toHaveAttribute("multiple");
  fireEvent.change(input, { target: { files: [file(), new File(["png"], "segunda.png", { type: "image/png" })] } });
  expect(calls).toEqual([]);
  expect(editor().getByRole("button", { name: "Imagen 4" })).toHaveAttribute("aria-pressed", "true");
  expect(editor().getByRole("button", { name: "Imagen 5" })).toBeVisible();
  await save(user);
  expect(await editor().findByRole("alert")).toHaveTextContent(status === 422 ? /ha sido rechazada/u : /no se ha podido confirmar la subida/iu);
  expect(writes(fetch)).toHaveLength(0);
  if (status === 503) {
    expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
    await user.click(editor().getByRole("button", { name: "Descartar imagen" }));
    await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  }
  await save(user); await updated();
  expect(calls).toEqual(status === 422 ? ["prueba.png", "segunda.png", "segunda.png"] : ["prueba.png", "segunda.png"]);
  expect(writes(fetch)).toHaveLength(1);
  expect(payload(fetch).slice(initial.length)).toEqual([
    { fileId: uploaded.fileId, associationProof: uploaded.associationProof, isPrimary: false, sortOrder: 22 },
    ...(status === 422 ? [{ fileId: second.fileId, associationProof: second.associationProof, isPrimary: false, sortOrder: 23 }] : []),
  ]);
});

it("avisa antes de cerrar y permite abandonar el borrador sin escribir", async () => {
  const fetch = setup(), user = userEvent.setup();
  const saveButton = await selectFile();
  expect(saveButton).toBeEnabled();
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  try {
    await user.click(editor().getByRole("button", { name: "Cerrar ventana" }));
    expect(saveButton).toBeVisible();
    await user.click(editor().getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.queryByRole("dialog", { name: "Editar galería" })).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false);
    expect(writes(fetch)).toHaveLength(0);
  } finally { confirm.mockRestore(); }
});

it("no asocia ni vuelve a subir una imagen cuyo comprobante ha caducado", async () => {
  let fail = true;
  const fetch = setup((path, options) => {
    if (path === base && options.method === "PUT" && fail) return problem(422);
  });
  const button = await selectFile(), user = userEvent.setup();
  await user.click(button);
  expect(await editor().findByRole("alert")).toHaveTextContent("Se conservan el borrador y las subidas confirmadas.");
  const now = Date.now(), clock = vi.spyOn(Date, "now").mockReturnValue(now + 60 * 60 * 1000);
  try {
    fail = false;
    await save(user);
    expect(await editor().findByRole("alert")).toHaveTextContent("El comprobante de prueba.png ha caducado.");
    expect(button).toBeDisabled();
    expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
    expect(writes(fetch)).toHaveLength(1);
  } finally { clock.mockRestore(); }
});

it("marca la primera imagen como principal en una galería vacía y permite volver sin retirarla", async () => {
  const fetch = setup(null, manager, []), user = userEvent.setup();
  await selectFile();
  expect(editor().getByRole("button", { name: "Quitar principal" })).toHaveAttribute("aria-pressed", "true");
  expect(editor().getByRole("button", { name: "Imagen 1 principal" })).toBeVisible();
  await user.click(editor().getByRole("button", { name: "Descartar imagen" }));
  const confirmation = within(screen.getByRole("dialog", { name: "Eliminar imagen" }));
  expect(confirmation.getByText("¿Quieres retirar esta imagen de la galería?")).toBeVisible();
  await user.click(confirmation.getByRole("button", { name: "Volver" }));
  expect(editor().getByRole("button", { name: "Imagen 1 principal" })).toBeVisible();
  expect(writes(fetch)).toHaveLength(0);
});
