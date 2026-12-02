import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { makeActivityDetail, activitySummary } from "../../../../tests/fixtures/activity.js";

const manager = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { ...manager, id: "9", administrativeRole: "general_administrator", managedEstablishmentId: null };
const token = "a".repeat(43), uploads = "/api/v1/files/uploads";
const initial = [{ fileId: "51", isPrimary: false, sortOrder: 2 }, { fileId: "52", isPrimary: true, sortOrder: 9 }];
const uploaded = { fileId: "53", kind: "image", originalName: "test.png", mimeType: "image/webp", sizeBytes: "3", width: 2, height: 2, associationProof: "private-proof" };
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
async function setup(type, { actor = manager, items = initial, handler } = {}) {
  const activity = { ...makeActivityDetail(type), publicationStatus: "published" };
  const collection = type === "event" ? "events" : "organized-rides", label = type === "event" ? "evento" : "salida";
  const base = `/api/v1/establishments/7/${collection}`, gallery = `/api/v1/${collection}/${activity.id}/images`;
  let stored = items.map(image => ({ ...image }));
  client = new QueryClient(); const fetch = vi.fn(async (path, options = {}) => {
    const result = await handler?.(path, options); if (result) return result;
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user: actor });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path.startsWith(`${base}?`)) return Response.json({ items: [{ ...activitySummary(activity), publicationStatus: "published" }], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    if (path === `${base}/${activity.id}`) return Response.json(activity);
    if (path === uploads) return Response.json(uploaded, { status: 201 });
    if (path === gallery) {
      if (options.method === "PUT") stored = JSON.parse(options.body).images.map(({ fileId, isPrimary, sortOrder }) => ({ fileId, isPrimary, sortOrder }));
      return Response.json({ items: stored });
    }
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [`/gestion/establecimientos/7/${type === "event" ? "eventos" : "salidas"}`] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: new RegExp(`^Ver ${label} ${activity.title},`, "u") }));
  const edit = await screen.findByRole("button", { name: "Editar galería" });
  if (!edit.disabled) await user.click(edit);
  return { fetch, user, base, gallery, activity, label, stored: () => stored };
}
const editor = () => within(screen.getByRole("dialog", { name: "Editar galería" }));
const save = user => user.click(editor().getByRole("button", { name: "Guardar", exact: true }));
async function upload(user) {
  const input = await screen.findByLabelText("Nuevas imágenes");
  await waitFor(() => expect(input).toBeEnabled());
  fireEvent.change(input, { target: { files: [new File(["png"], "test.png", { type: "image/png" })] } });
  await save(user);
}

it.each(["event", "ride"])("cierra el editor de %s y vuelve al detalle con el foco restaurado", async type => {
  await setup(type);
  const editor = screen.getByRole("dialog", { name: "Editar galería" });
  expect(await within(editor).findByRole("button", { name: "Imagen 2 principal" })).toBeEnabled();
  fireEvent(editor, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog", { name: "Editar galería" })).not.toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: `Editar ${type === "event" ? "evento" : "salida"}` })).toBeVisible();
  expect(screen.getByRole("button", { name: "Editar galería" })).toHaveFocus();
});

it.each(["event", "ride"])("conserva los cambios de %s como borrador hasta confirmar", async type => {
  const { user, fetch, gallery, stored } = await setup(type);
  await user.click(screen.getByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  expect(stored()).toEqual(initial);
  expect(fetch.mock.calls.some(([path, options]) => path === gallery && options.method === "PUT")).toBe(false);
  await user.click(within(screen.getByRole("dialog", { name: "Editar galería" })).getByRole("button", { name: "Guardar", exact: true }));
  await waitFor(() => expect(stored()).toEqual([{ fileId: "52", isPrimary: true, sortOrder: 9 }]));
});

it.each([["event", manager], ["ride", manager], ["event", admin], ["ride", admin]])("sube y asocia en %s con %s conservando imágenes y reservas", async (type, actor) => {
  const { fetch, user, base, gallery, activity, stored } = await setup(type, { actor });
  const invalidations = vi.spyOn(client, "invalidateQueries"); await upload(user);
  await screen.findByText("Galería actualizada correctamente.");
  const start = fetch.mock.calls.findIndex(([path]) => path === uploads);
  expect(fetch.mock.calls.slice(start, start + 5).map(([path, options]) => [path, options.method ?? "GET"]))
    .toEqual([[uploads, "POST"], [`${base}/${activity.id}`, "GET"], [gallery, "GET"], [gallery, "PUT"], [gallery, "GET"]]);
  const options = fetch.mock.calls[start][1]; expect(options.body).toBeInstanceOf(FormData);
  expect(options.body.get("targetType")).toBe(type); expect(options.body.get("targetId")).toBe(activity.id);
  expect(options.headers).toEqual({ Accept: "application/json", "X-CSRF-Token": token }); expect(options.credentials).toBe("same-origin");
  const put = fetch.mock.calls.find(([path, options]) => path === gallery && options.method === "PUT")[1];
  expect(JSON.parse(put.body).images).toEqual([...initial, { fileId: uploaded.fileId, isPrimary: false, sortOrder: 10, associationProof: uploaded.associationProof }]);
  expect(put.headers["X-CSRF-Token"]).toBe(token); expect(stored()).toHaveLength(3);
  await user.click(within(screen.getByRole("dialog", { name: "Editar galería" })).getByRole("button", { name: "Imagen 2 principal" }));
  expect(within(screen.getByRole("dialog", { name: "Editar galería" })).getByRole("img", { name: `Imagen principal ${type === "event" ? "del evento" : "de la salida"} 21` }))
    .toHaveAttribute("src", `/api/v1/images/52/content?resourceType=${type}&resourceId=21`);
  expect(invalidations).toHaveBeenCalledWith({ queryKey: ["activities"] });
  expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
  expect(document.body).not.toHaveTextContent(uploaded.associationProof);
});

it.each(["event", "ride"])("cambia y retira principal, reordena y desvincula en %s", async type => {
  const { user, stored, fetch } = await setup(type);
  await user.click(await editor().findByRole("button", { name: "Establecer como principal" }));
  await user.click(editor().getByRole("button", { name: "Retrasar imagen" }));
  await user.click(editor().getByRole("button", { name: "Quitar principal" }));
  await user.click(editor().getByRole("button", { name: "Imagen 1" }));
  await user.click(editor().getByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  expect(stored()).toEqual(initial);
  await save(user);
  await waitFor(() => expect(stored()).toEqual([{ fileId: "51", isPrimary: false, sortOrder: 9 }]));
  expect(fetch.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});

it.each(["event", "ride"])("recupera una escritura incierta en %s sin repetirla y bloquea selección, edición y salida", async type => {
  const { user, fetch, gallery, activity, label } = await setup(type, { handler: (path, options) => path.endsWith("/images") && options.method === "PUT" ? problem(503) : null });
  fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Borrador conservado" } });
  await user.click(await screen.findByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  await save(user);
  expect(await screen.findByText(/No se ha podido confirmar el guardado/u)).toBeVisible();
  expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeDisabled();
  expect(screen.getByRole("button", { name: new RegExp(`^Ver ${label} ${activity.title},`, "u") })).toBeDisabled();
  await act(async () => { await router.navigate("/gestion/establecimientos/7/informacion"); });
  const dialog = await screen.findByRole("alertdialog"); expect(within(dialog).getByRole("button", { name: "Descartar y salir" })).toBeDisabled();
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  await user.click(screen.getByRole("button", { name: "Consultar estado de las imágenes" }));
  await screen.findByText(/Galería consultada/u);
  expect(editor().getByRole("button", { name: "Guardar", exact: true })).toBeEnabled();
  expect(fetch.mock.calls.filter(([path, options]) => path === gallery && options.method === "PUT")).toHaveLength(1);
});

it.each(["event", "ride"])("no asocia si %s deja de pertenecer al contexto durante la subida", async type => {
  let moved = false;
  const { user, fetch } = await setup(type, { handler: path => {
    if (path === uploads) { moved = true; return Response.json(uploaded, { status: 201 }); }
    if (moved && path.startsWith("/api/v1/establishments/7/") && path.endsWith("/21")) return problem(404);
  } });
  await upload(user);
  await waitFor(() => expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument());
  expect(fetch.mock.calls.some(([, options]) => options.method === "PUT")).toBe(false);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it.each(["event", "ride"])("muestra vacío y permite reintentar una consulta fallida de %s", async type => {
  let fail = true; const { user } = await setup(type, { items: [], handler: path => path.endsWith("/images") && fail ? problem(503) : null });
  expect(await screen.findByText("No se han podido cargar las imágenes.")).toBeVisible(); fail = false;
  await user.click(screen.getByRole("button", { name: "Reintentar galería" }));
  expect(await screen.findByText("No hay imágenes asociadas.")).toBeVisible();
  fireEvent(screen.getByRole("dialog", { name: "Editar galería" }), new Event("cancel", { cancelable: true }));
  const title = screen.getByLabelText("Título"); fireEvent.change(title, { target: { value: "Borrador conservado" } });
  await user.click(screen.getByRole("button", { name: "Editar galería" }));
  fireEvent(screen.getByRole("dialog", { name: "Editar galería" }), new Event("cancel", { cancelable: true }));
  expect(title).toHaveValue("Borrador conservado");
});

it.each([["event", 401], ["ride", 403]])("gestiona pérdida de sesión o permiso en %s (%i)", async (type, status) => {
  const { user } = await setup(type, { handler: (path, options) => path.endsWith("/images") && options.method === "PUT" ? problem(status) : null });
  await user.click(await screen.findByRole("button", { name: "Desvincular imagen" }));
  await user.click(within(screen.getByRole("dialog", { name: "Eliminar imagen" })).getByRole("button", { name: "Eliminar" }));
  await save(user);
  if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
  else await waitFor(() => expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument());
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(document.body).not.toHaveTextContent("private-marker");
});

it("cancela una intención de carga si cambia la asignación del gestor mientras obtiene CSRF", async () => {
  let finish; const { user, fetch } = await setup("event", { handler: path => path === "/api/v1/auth/csrf" ? new Promise(resolve => { finish = resolve; }) : null });
  await upload(user); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { client.setQueryData(["auth", "session"], { authenticated: true, user: { ...manager, managedEstablishmentId: "8" } }); });
  await act(async () => finish(Response.json({ csrfToken: token })));
  expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false);
  await waitFor(() => expect(screen.queryByLabelText("Nuevas imágenes")).not.toBeInTheDocument()); expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
