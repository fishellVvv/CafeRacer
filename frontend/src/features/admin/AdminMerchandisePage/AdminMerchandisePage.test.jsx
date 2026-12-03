import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
const actor = { id: "8", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const base = "/api/v1/admin/merchandise", token = "a".repeat(43);
const draft = { id: "9007199254740993", name: "Camiseta", description: null, category: null, priceEur: null, sizesDescription: null, coloursDescription: null, featuresDescription: null, publicationStatus: "draft", primaryImageFileId: null, images: [] };
const published = { ...draft, id: "9", name: "Taza", description: "Descripción", category: "other", priceEur: "9.90", publicationStatus: "published", primaryImageFileId: "10", images: [{ fileId: "10", isPrimary: true, sortOrder: 1 }] };
const problem = status => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } });
let client; afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });
function setup(handler, user = actor) {
  client = new QueryClient(); const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const result = await handler?.(path, options); if (result) return result;
    if (path.startsWith(base + "?publicationStatus=")) {
      return Response.json({ items: [published, draft].filter(product => product.publicationStatus === path.split("=")[1]) });
    }
    if (path === base) return Response.json({ items: [published, draft] });
    if (path === `${base}/${draft.id}`) return Response.json(draft);
    if (path === `${base}/${published.id}`) return Response.json(published);
    return problem(404);
  }); vi.stubGlobal("fetch", fetch);
  const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/admin/merchandising"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return { fetch, router };
}
it("combina nombre y categoría sobre la colección completa del estado consultado", async () => {
  const user = userEvent.setup(), { fetch } = setup();
  const list = within(await screen.findByRole("region", { name: "Productos" }));
  const row = await list.findByRole("button", { name: "Ver producto Taza" });
  expect(row).toHaveTextContent(/Taza.*Otros.*9,90\s+€.*Publicado/u);
  expect(row).not.toHaveTextContent("Identificador");
  await user.type(list.getByRole("searchbox", { name: "Buscar por nombre" }), "AZ");
  expect(list.queryByRole("button", { name: "Ver producto Camiseta" })).not.toBeInTheDocument();
  expect(row).toBeVisible();
  await user.selectOptions(list.getByLabelText("Categoría"), "clothing");
  expect(list.getByText("No hay productos que coincidan con los filtros.")).toBeVisible();
  await user.selectOptions(list.getByLabelText("Categoría"), "other");
  await user.selectOptions(list.getByLabelText("Estado"), "published");
  expect(await list.findByRole("button", { name: "Ver producto Taza" })).toBeVisible();
  expect(list.getByRole("searchbox")).toHaveValue("AZ");
  expect(list.getByLabelText("Categoría")).toHaveValue("other");
  expect(fetch.mock.calls.filter(([path]) => path.startsWith(base)).map(([path]) => path)).toEqual([base, base + "?publicationStatus=published"]);
  await user.selectOptions(list.getByLabelText("Estado"), "withdrawn");
  expect(await list.findByText("No hay productos que coincidan con los filtros.")).toBeVisible();
  expect(fetch.mock.calls.some(([path]) => path === base + "?publicationStatus=withdrawn")).toBe(true);
});
it("deniega gestores sin cargar productos", async () => {
  const { fetch } = setup(null, { ...actor, administrativeRole: "establishment_manager", managedEstablishmentId: "7" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch.mock.calls.some(([path]) => path === base)).toBe(false);
});
it("crea borrador vacío con CSRF y muestra su detalle", async () => {
  const user = userEvent.setup(), { fetch } = setup((path, options) => path === base && options.method === "POST" ? Response.json(draft, { status: 201 }) : null);
  await user.click(await screen.findByRole("button", { name: "Crear producto", exact: true })); await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  expect(await screen.findByText("Producto guardado.")).toBeVisible(); const call = fetch.mock.calls.find(([path, options]) => path === base && options.method === "POST");
  expect(JSON.parse(call[1].body)).toEqual({}); expect(call[1].headers["X-CSRF-Token"]).toBe(token);
  expect(screen.getByRole("button", { name: "Publicar", exact: true })).toBeDisabled(); expect(screen.getByRole("button", { name: "Editar galería" })).toBeVisible();
});
it("edita parcialmente y valida precio y obligatorios de un publicado", async () => {
  const user = userEvent.setup(); let body; setup((path, options) => { if (path === `${base}/9` && options.method === "PATCH") { body = JSON.parse(options.body); return Response.json({ ...published, ...body }); } });
  await user.click(await screen.findByRole("button", { name: "Ver producto Taza" })); await user.click(await screen.findByRole("button", { name: "Editar", exact: true }));
  fireEvent.change(screen.getByLabelText("Precio en euros"), { target: { value: "1.999" } }); await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  expect(screen.getByText("Indica un precio positivo con dos decimales.")).toBeVisible(); expect(screen.getByLabelText("Precio en euros")).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(screen.getByLabelText("Precio en euros"), { target: { value: "9.90" } }); fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "" } });
  await user.click(screen.getByRole("button", { name: "Guardar", exact: true })); expect(screen.getByText("Este dato es obligatorio para un producto publicado.")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nueva" } }); await user.click(screen.getByRole("button", { name: "Guardar", exact: true }));
  await waitFor(() => expect(body).toEqual({ name: "Nueva" })); expect(await screen.findByText("Producto guardado.")).toBeVisible();
});
it("retira y republica previa confirmación", async () => {
  const user = userEvent.setup(); let state = { ...published }; const actions = [];
  setup((path, options) => { if (path === `${base}/9` && !options.method) return Response.json(state);
    if (path === `${base}/9/withdraw` || path === `${base}/9/publish`) { actions.push(path); state = { ...state, publicationStatus: path.endsWith("withdraw") ? "withdrawn" : "published" }; return Response.json(state); } });
  await user.click(await screen.findByRole("button", { name: "Ver producto Taza" }));
  const withdraw = await screen.findByRole("button", { name: "Retirar", exact: true });
  await user.click(withdraw);
  const confirmWithdrawal = screen.getByRole("dialog", { name: "Confirmar retirada" });
  await user.click(within(confirmWithdrawal).getByRole("button", { name: "Volver" }));
  expect(withdraw).toHaveFocus();
  expect(actions).toHaveLength(0);
  await user.click(withdraw);
  fireEvent(screen.getByRole("dialog", { name: "Confirmar retirada" }), new Event("cancel", { bubbles: true, cancelable: true }));
  expect(withdraw).toHaveFocus();
  expect(actions).toHaveLength(0);
  await user.click(withdraw);
  await user.click(within(screen.getByRole("dialog", { name: "Confirmar retirada" })).getByRole("button", { name: "Confirmar retirada" })); expect(await screen.findByText("Producto retirado.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Publicar", exact: true })); await user.click(within(screen.getByRole("dialog", { name: "Confirmar publicación" })).getByRole("button", { name: "Confirmar publicación" }));
  expect(await screen.findByText("Producto publicado.")).toBeVisible(); expect(actions).toHaveLength(2);
});
it("protege el borrador al cerrar la edición y devuelve el foco al detalle al descartarlo", async () => {
  const user = userEvent.setup(), { fetch } = setup();
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  try {
    await user.click(await screen.findByRole("button", { name: "Ver producto Taza" }));
    const edit = await screen.findByRole("button", { name: "Editar", exact: true });
    await user.click(edit);
    const dialog = screen.getByRole("dialog", { name: "Editar producto" });
    const form = within(dialog);
    expect(form.getByLabelText("Nombre")).toHaveFocus();
    expect(form.getByLabelText("Descripción").tagName).toBe("TEXTAREA");
    expect(form.getByLabelText("Características").tagName).toBe("TEXTAREA");
    await user.type(form.getByLabelText("Características"), "Cerámica");
    fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(form.getByLabelText("Características")).toHaveValue("Cerámica");
    await user.click(form.getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.getByRole("dialog", { name: "Taza" })).toBeVisible();
    expect(edit).toHaveFocus();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.filter(([, options]) => options?.method === "PATCH")).toHaveLength(0);
  } finally { confirm.mockRestore(); }
});
it("protege el borrador y consulta una respuesta incierta sin repetir la escritura", async () => {
  const user = userEvent.setup(); let writes = 0; const { router } = setup((path, options) => { if (path === `${base}/${draft.id}` && options.method === "PATCH") { writes++; return problem(503); } });
  await user.click(await screen.findByRole("button", { name: "Ver producto Camiseta" })); await user.click(await screen.findByRole("button", { name: "Editar", exact: true }));
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nuevo" } });
  await act(async () => { await router.navigate("/admin/rutas"); });
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Seguir editando" })); expect(router.state.location.pathname).toBe("/admin/merchandising");
  await user.click(screen.getByRole("button", { name: "Guardar", exact: true })); expect(await screen.findByRole("alert")).toHaveTextContent("No se conoce el resultado");
  await user.click(screen.getByRole("button", { name: "Consultar estado persistido" })); expect(await screen.findByText(/Estado persistido: Borrador/u)).toBeVisible();
  expect(screen.getByLabelText("Nombre")).toHaveValue("Nuevo"); await user.click(screen.getByRole("button", { name: "Conservar borrador" })); expect(writes).toBe(1);
});

it("evita envíos simultáneos y recupera una creación incierta sin limitar el listado", async () => {
  const user = userEvent.setup(); let finish, writes = 0; const { fetch } = setup((path, options) => {
    if (path === base && options.method === "POST") { writes++; return new Promise(resolve => { finish = () => resolve(problem(503)); }); }
  });
  const list = within(await screen.findByRole("region", { name: "Productos" }));
  await user.selectOptions(list.getByLabelText("Estado"), "published");
  await user.type(list.getByRole("searchbox"), "Taza");
  await user.selectOptions(list.getByLabelText("Categoría"), "other");
  await user.click(screen.getByRole("button", { name: "Crear producto", exact: true }));
  const form = screen.getByRole("button", { name: "Guardar", exact: true }).closest("form");
  fireEvent.submit(form); fireEvent.submit(form); await waitFor(() => expect(writes).toBe(1)); finish();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se conoce el resultado");
  await user.click(screen.getByRole("button", { name: "Consultar estado persistido" }));
  expect(await screen.findByText(/Revisa el listado/u)).toBeVisible();
  expect(list.getByLabelText("Estado")).toHaveValue("");
  expect(list.getByLabelText("Categoría")).toHaveValue("");
  expect(list.getByRole("searchbox")).toHaveValue("");
  expect(fetch.mock.calls.filter(([path, options]) => path === base && options.method === "POST")).toHaveLength(1);
});

const uploads = "/api/v1/files/uploads", images = `${base}/${draft.id}/images`;
const uploadResult = { fileId: "9007199254740995", kind: "image", originalName: "producto.png", mimeType: "image/webp", sizeBytes: "3",
  width: 640, height: 480, associationProof: "opaque-upload-proof" };
const association = { fileId: uploadResult.fileId, isPrimary: true, sortOrder: 0 };
const imageFile = (type = "image/png", size = 3) => new File([new Uint8Array(size)], "producto.png", { type });
const editor = () => within(screen.getByRole("dialog", { name: "Editar galería" }));
const save = user => user.click(editor().getByRole("button", { name: "Guardar", exact: true }));
async function openGallery(user) { await user.click(await screen.findByRole("button", { name: "Editar galería" })); }
async function selectImage(file = imageFile()) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Ver producto Camiseta" }));
  await openGallery(user);
  const input = await screen.findByLabelText("Nuevas imágenes");
  fireEvent.change(input, { target: { files: [file] } });
  return { user, input, file };
}

it("carga FormData, reconsulta, asocia con comprobante y permite publicar tras consultar el detalle", async () => {
  let stored = { ...draft, description: "Algodón", category: "clothing", priceEur: "29.90" };
  const { fetch } = setup(path => {
    if (path === uploads) return Response.json(uploadResult, { status: 201 });
    if (path === `${base}/${draft.id}`) return Response.json(stored);
    if (path === images) { stored = { ...stored, primaryImageFileId: association.fileId, images: [association] }; return Response.json({ items: [association] }); }
    if (path === `${base}/${draft.id}/publish`) { stored = { ...stored, publicationStatus: "published" }; return Response.json(stored); }
  });
  const { user, file } = await selectImage();
  const invalidations = vi.spyOn(client, "invalidateQueries");
  await save(user);
  expect(await screen.findByText("Galería actualizada correctamente.")).toBeVisible();
  const start = fetch.mock.calls.findIndex(([path]) => path === uploads);
  expect(fetch.mock.calls.slice(start, start + 4).map(([path, options]) => [path, options.method ?? "GET"]))
    .toEqual([[uploads, "POST"], [`${base}/${draft.id}`, "GET"], [images, "PUT"], [`${base}/${draft.id}`, "GET"]]);
  const uploadOptions = fetch.mock.calls[start][1];
  expect(uploadOptions).toMatchObject({ credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": token } });
  expect(uploadOptions.headers).not.toHaveProperty("Content-Type");
  expect(uploadOptions.body).toBeInstanceOf(FormData);
  expect([...uploadOptions.body.keys()]).toEqual(["file", "kind", "targetType", "targetId"]);
  expect(uploadOptions.body.get("file").name).toBe(file.name);
  expect(uploadOptions.body.get("kind")).toBe("image"); expect(uploadOptions.body.get("targetType")).toBe("merchandise");
  expect(uploadOptions.body.get("targetId")).toBe(draft.id);
  const put = fetch.mock.calls.find(([path]) => path === images)[1];
  expect(put).toMatchObject({ method: "PUT", credentials: "same-origin", headers: { "X-CSRF-Token": token, "Content-Type": "application/json" } });
  expect(JSON.parse(put.body)).toEqual({ images: [{ ...association, associationProof: uploadResult.associationProof }] });
  expect(screen.getByRole("img", { name: "Imagen principal del producto 9007199254740993" })).toHaveAttribute("src",
    `/api/v1/images/${association.fileId}/content?resourceType=merchandise&resourceId=${draft.id}`);
  expect(screen.getByLabelText("Nuevas imágenes")).toBeEnabled();
  expect(document.body).not.toHaveTextContent(uploadResult.associationProof);
  expect(invalidations).toHaveBeenCalledWith({ queryKey: ["merchandise"] });
  expect(invalidations).toHaveBeenCalledWith({ queryKey: ["private", "admin-merchandise", actor.id, "list"] });
  expect(stored.name).toBe(draft.name); expect(stored.description).toBe("Algodón"); expect(stored.priceEur).toBe("29.90");
  await user.click(editor().getByRole("button", { name: "Cerrar ventana" }));
  await user.click(screen.getByRole("button", { name: "Publicar", exact: true }));
  await user.click(within(screen.getByRole("dialog", { name: "Confirmar publicación" })).getByRole("button", { name: "Confirmar publicación" }));
  expect(await screen.findByText("Producto publicado.")).toBeVisible();
});

it.each(["image/jpeg", "image/png", "image/webp"])("acepta %s y bloquea envíos simultáneos y otras operaciones", async type => {
  let finish;
  const { fetch, router } = setup(path => path === uploads ? new Promise(resolve => { finish = () => resolve(problem(422)); }) : null);
  const { user, input } = await selectImage(imageFile(type, 4 * 1024 * 1024));
  expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
  const button = editor().getByRole("button", { name: "Guardar", exact: true });
  fireEvent.click(button); fireEvent.click(button);
  await waitFor(() => expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1));
  expect(input).toBeDisabled(); expect(screen.getByRole("button", { name: "Editar", exact: true })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Crear producto", exact: true })).toBeDisabled();
  await act(async () => { await router.navigate("/admin/rutas"); });
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByRole("button", { name: "Descartar y salir" })).toBeDisabled();
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  expect(router.state.location.pathname).toBe("/admin/merchandising");
  await act(async () => finish());
  expect(await screen.findByRole("alert")).toHaveTextContent("La imagen ha sido rechazada");
  expect(input).toBeEnabled(); expect(fetch.mock.calls.some(([path]) => path === images)).toBe(false);
});

it.each([["image/gif", 3], ["image/svg+xml", 3], ["image/png", 4 * 1024 * 1024 + 1], ["image/png", 0]])(
  "rechaza formato o tamaño inválido (%s, %i)", async (type, size) => {
    const { fetch } = setup(); await selectImage(imageFile(type, size));
    expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
    expect(await screen.findByRole("alert")).toHaveTextContent("Selecciona una imagen JPEG, PNG o WebP no vacía de hasta 4 MiB");
    expect(fetch.mock.calls.some(([path]) => path === uploads || path === images || path === "/api/v1/auth/csrf")).toBe(false);
  });

it.each(["gallery", "status"])("no reemplaza el producto si cambia su %s durante la carga", async change => {
  let stored = draft;
  const { fetch } = setup(path => {
    if (path === uploads) { stored = change === "gallery" ? { ...draft, primaryImageFileId: "10", images: published.images }
      : { ...published, id: draft.id }; return Response.json(uploadResult, { status: 201 }); }
    if (path === `${base}/${draft.id}`) return Response.json(stored);
  });
  const { user } = await selectImage(); await save(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("La galería ha cambiado");
  expect(fetch.mock.calls.some(([path]) => path === images)).toBe(false);
  expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Editar", exact: true })).toBeDisabled();
});

it.each(["upload", "association", "invalid-upload", "invalid-association"])("consulta el estado tras %s sin repetir cargas ni asociaciones", async failure => {
  let stored = draft;
  const { fetch } = setup(path => {
    if (path === uploads) return failure === "upload" ? problem(503)
      : Response.json(failure === "invalid-upload" ? { ...uploadResult, fileId: "invalid" } : uploadResult, { status: 201 });
    if (path === `${base}/${draft.id}`) return Response.json(stored);
    if (path === images) {
      if (failure === "invalid-association") { stored = { ...draft, primaryImageFileId: association.fileId, images: [association] }; return Response.json({ unexpected: true }); }
      return problem(422);
    }
  });
  const { user } = await selectImage(); await save(user);
  const uploadsUncertain = failure === "upload" || failure === "invalid-upload";
  expect(await editor().findByRole("alert")).toHaveTextContent(uploadsUncertain ? /No se ha podido confirmar la subida/u
    : failure === "association" ? /Se conservan el borrador/u : /Consulta la galería/u);
  expect(screen.getByRole("button", { name: "Editar", exact: true })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Crear producto", exact: true })).toBeDisabled();
  const writes = fetch.mock.calls.filter(([path]) => path === uploads || path === images).length;
  if (uploadsUncertain) {
    expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
    await user.click(editor().getByRole("button", { name: "Descartar imagen" }));
    await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  } else if (failure === "invalid-association") {
    await user.click(editor().getByRole("button", { name: "Consultar estado de las imágenes" }));
    expect(await screen.findByText("Galería actualizada correctamente.")).toBeVisible();
  } else expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeEnabled();
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
  expect(fetch.mock.calls.filter(([path]) => path === uploads || path === images)).toHaveLength(writes);
  expect(document.body).not.toHaveTextContent(uploadResult.associationProof);
  if (failure.startsWith("invalid-upload") || failure === "upload") expect(fetch.mock.calls.some(([path]) => path === images)).toBe(false);
});

it.each([[401, "upload"], [403, "upload"], [401, "association"], [403, "association"]])(
  "gestiona pérdida de sesión o permisos (%i en %s) sin mostrar comprobantes", async (status, stage) => {
  const { fetch } = setup(path => path === uploads ? stage === "upload" ? problem(status) : Response.json(uploadResult, { status: 201 })
    : path === images ? problem(status) : null);
  const { user } = await selectImage(); await save(user);
  if (status === 401) expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([path]) => path === images)).toHaveLength(stage === "upload" ? 0 : 1);
  expect(document.body).not.toHaveTextContent(uploadResult.associationProof);
});

it.each(["published", "withdrawn"])("ofrece galería para %s y borradores existentes, pero no durante creación", async publicationStatus => {
  const user = userEvent.setup();
  setup(path => path === `${base}/${draft.id}` ? Response.json({ ...draft, primaryImageFileId: "10", images: published.images })
    : path === `${base}/9` ? Response.json({ ...published, publicationStatus }) : null);
  await user.click(await screen.findByRole("button", { name: "Crear producto", exact: true }));
  expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument();
  await user.click(within(screen.getByRole("dialog", { name: "Crear producto" })).getByRole("button", { name: "Cerrar ventana" }));
  await user.click(screen.getByRole("button", { name: "Ver producto Taza" }));
  const metadata = await within(await screen.findByRole("dialog", { name: "Taza" })).findByText("Identificador: 9 ·");
  expect(metadata).toBeVisible();
  expect(metadata).toHaveTextContent(`Identificador: 9 · ${publicationStatus === "published" ? "Publicado" : "Retirado"}`);
  await openGallery(user);
  expect(screen.getByLabelText("Nuevas imágenes")).toBeEnabled();
  await user.click(editor().getByRole("button", { name: "Cerrar ventana" }));
  await user.click(within(screen.getByRole("dialog", { name: "Taza" })).getByRole("button", { name: "Cerrar ventana" }));
  await user.click(screen.getByRole("button", { name: "Ver producto Camiseta" }));
  expect(await within(await screen.findByRole("dialog", { name: "Camiseta" })).findByText(`Identificador: ${draft.id} ·`)).toHaveTextContent("Borrador");
  await openGallery(user);
  expect(screen.getByLabelText("Nuevas imágenes")).toBeEnabled();
});

it("mantiene el bloqueo si falla la consulta posterior y permite recuperarla sin nuevas escrituras", async () => {
  let reads = 0;
  const { fetch } = setup(path => path === uploads ? Response.json(uploadResult, { status: 201 })
    : path === images ? problem(503)
      : path === `${base}/${draft.id}` && ++reads === 4 ? problem(503) : null);
  const { user } = await selectImage(); await save(user);
  await user.click(await screen.findByRole("button", { name: "Consultar estado de las imágenes" }));
  expect(await screen.findByText("No se ha podido consultar la galería. Inténtalo de nuevo.")).toHaveAttribute("role", "alert");
  expect(screen.getByRole("button", { name: "Editar", exact: true })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Consultar estado de las imágenes" }));
  expect(await screen.findByText(/Galería consultada/u)).toBeVisible();
  expect(screen.getByRole("button", { name: "Editar", exact: true })).toBeDisabled();
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(true);
  await user.click(editor().getByRole("button", { name: "Cerrar ventana" }));
  expect(confirm).toHaveBeenCalled();
  confirm.mockRestore();
  await waitFor(() => expect(screen.getByRole("button", { name: "Editar", exact: true })).toBeEnabled());
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
  expect(fetch.mock.calls.filter(([path]) => path === images)).toHaveLength(1);
});

it.each(["draft", "published", "withdrawn"])("gestiona principal, orden y desvinculación en %s conservando el producto", async publicationStatus => {
  const user = userEvent.setup(), puts = [];
  let stored = { ...published, publicationStatus, images: [...published.images, { fileId: "12", isPrimary: false, sortOrder: 7 }] };
  const { fetch } = setup((path, options) => {
    if (path === `${base}/9`) return Response.json(stored);
    if (path === `${base}/9/images`) {
      expect(options.method).toBe("PUT"); const images = JSON.parse(options.body).images; puts.push(images);
      stored = { ...stored, images, primaryImageFileId: images.find(image => image.isPrimary)?.fileId ?? null }; return Response.json({ items: images });
    }
  });
  await user.click(await screen.findByRole("button", { name: "Ver producto Taza" }));
  await openGallery(user);
  const gallery = await editor().findByRole("list", { name: "Miniaturas del producto" });
  expect(gallery.querySelectorAll("img")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Quitar principal" }).disabled).toBe(publicationStatus === "published");
  expect(screen.getByRole("button", { name: "Desvincular imagen" }).disabled).toBe(publicationStatus === "published");
  await user.click(editor().getByRole("button", { name: "Retrasar imagen" }));
  expect(editor().getByRole("button", { name: "Imagen 2 principal" })).toHaveAttribute("aria-pressed", "true");
  await user.click(editor().getByRole("button", { name: "Imagen 1" }));
  await user.click(editor().getByRole("button", { name: "Establecer como principal" }));
  await user.click(editor().getByRole("button", { name: "Imagen 2" }));
  await user.click(editor().getByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  expect(puts).toHaveLength(0);
  await save(user);
  await screen.findByText("Galería actualizada correctamente.");
  expect(stored.images).toEqual([{ fileId: "12", isPrimary: true, sortOrder: 1 }]);
  expect(stored.primaryImageFileId).toBe("12");
  expect(puts).toHaveLength(1); expect(stored.name).toBe(published.name); expect(stored.priceEur).toBe(published.priceEur);
  expect(stored.publicationStatus).toBe(publicationStatus);
  expect(fetch.mock.calls.filter(([path, options]) => path.endsWith("/images") && options.method !== "PUT")).toHaveLength(0);
  expect(fetch.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});

it("incorpora una fotografía adicional a un publicado conservando principal y comprobante", async () => {
  let stored = published, body;
  const { fetch } = setup((path, options) => {
    if (path === `${base}/9`) return Response.json(stored);
    if (path === uploads) return Response.json(uploadResult, { status: 201 });
    if (path === `${base}/9/images`) {
      body = JSON.parse(options.body); stored = { ...stored, images: body.images.map(({ fileId, isPrimary, sortOrder }) => ({ fileId, isPrimary, sortOrder })) };
      return Response.json({ items: stored.images });
    }
  });
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: "Ver producto Taza" }));
  await openGallery(user);
  fireEvent.change(await screen.findByLabelText("Nuevas imágenes"), { target: { files: [imageFile()] } });
  await save(user);
  await screen.findByText("Galería actualizada correctamente.");
  expect(body.images).toEqual([...published.images, { fileId: uploadResult.fileId, isPrimary: false, sortOrder: 2, associationProof: uploadResult.associationProof }]);
  expect(stored.primaryImageFileId).toBe("10"); expect(stored.publicationStatus).toBe("published");
  expect(fetch.mock.calls.filter(([path]) => path === uploads)).toHaveLength(1);
  expect(document.body).not.toHaveTextContent(uploadResult.associationProof);
});

it.each(["draft", "withdrawn"])("permite quitar la principal y vaciar una galería %s", async publicationStatus => {
  let stored = { ...published, publicationStatus };
  setup((path, options) => {
    if (path === `${base}/9`) return Response.json(stored);
    if (path === `${base}/9/images`) {
      const images = JSON.parse(options.body).images; stored = { ...stored, images, primaryImageFileId: images.find(image => image.isPrimary)?.fileId ?? null };
      return Response.json({ items: images });
    }
  });
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: "Ver producto Taza" }));
  await openGallery(user);
  await user.click(await editor().findByRole("button", { name: "Quitar principal" }));
  await save(user);
  await screen.findByText("Galería actualizada correctamente.");
  expect(stored.primaryImageFileId).toBeNull();
  await waitFor(() => expect(screen.getByRole("button", { name: "Desvincular imagen" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  expect(await screen.findByText("No hay imágenes asociadas.")).toBeVisible();
  await save(user);
  await waitFor(() => expect(stored.images).toEqual([]));
  expect(stored.images).toEqual([]); expect(screen.getByRole("button", { name: "Publicar", exact: true })).toBeDisabled();
});

it("revalida la publicación antes de quitar una principal y no envía una galería inválida", async () => {
  let reads = 0; const { fetch } = setup(path => path === `${base}/9` ? Response.json({ ...published, publicationStatus: ++reads === 1 ? "draft" : "published" }) : null);
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: "Ver producto Taza" }));
  await openGallery(user);
  await user.click(await editor().findByRole("button", { name: "Quitar principal" }));
  await save(user);
  expect(await editor().findByRole("alert")).toHaveTextContent("Un producto publicado debe conservar una imagen principal");
  expect(fetch.mock.calls.some(([, options]) => options.method === "PUT")).toBe(false);
  expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
});
