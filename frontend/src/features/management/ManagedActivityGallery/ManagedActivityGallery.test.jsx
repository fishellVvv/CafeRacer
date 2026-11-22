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
    if (path === base) return Response.json({ items: [{ ...activitySummary(activity), publicationStatus: "published" }] });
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
  const user = userEvent.setup(); await user.click(await screen.findByRole("button", { name: `Ver ${label} ${activity.title}` }));
  await screen.findByRole("heading", { name: `Imágenes ${type === "event" ? "del evento" : "de la salida"}` });
  return { fetch, user, base, gallery, activity, label, stored: () => stored };
}
async function upload(user) {
  fireEvent.change(await screen.findByLabelText("Nueva imagen"), { target: { files: [new File(["png"], "test.png", { type: "image/png" })] } });
  await user.click(screen.getByRole("button", { name: "Subir y asociar imagen" }));
}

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
  expect(screen.getByRole("img", { name: `Imagen principal ${type === "event" ? "del evento" : "de la salida"} 21` }))
    .toHaveAttribute("src", `/api/v1/images/52/content?resourceType=${type}&resourceId=21&variant=thumbnail`);
  expect(invalidations).toHaveBeenCalledWith({ queryKey: ["activities"] });
  expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
  expect(document.body).not.toHaveTextContent(uploaded.associationProof);
});

it.each(["event", "ride"])("cambia y retira principal, reordena y desvincula en %s", async type => {
  const { user, stored, fetch } = await setup(type);
  await user.click(await screen.findByRole("button", { name: "Establecer como principal: imagen 1" }));
  await screen.findByText("Galería actualizada correctamente."); expect(stored()[0].isPrimary).toBe(true);
  await user.click(screen.getByRole("button", { name: "Mover después: imagen 1" }));
  await waitFor(() => expect(stored().map(image => image.fileId)).toEqual(["52", "51"]));
  await waitFor(() => expect(screen.getByRole("button", { name: "Quitar principal: imagen 2" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Quitar principal: imagen 2" }));
  await waitFor(() => expect(stored().some(image => image.isPrimary)).toBe(false));
  await waitFor(() => expect(screen.getByRole("button", { name: "Desvincular: imagen 1" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Desvincular: imagen 1" }));
  await waitFor(() => expect(stored()).toEqual([{ fileId: "51", isPrimary: false, sortOrder: 9 }]));
  expect(fetch.mock.calls.some(([, options]) => options.method === "DELETE")).toBe(false);
});

it.each(["event", "ride"])("recupera una escritura incierta en %s sin repetirla y bloquea selección, edición y salida", async type => {
  const { user, fetch, gallery, activity, label } = await setup(type, { handler: (path, options) => path.endsWith("/images") && options.method === "PUT" ? problem(503) : null });
  await user.click(await screen.findByRole("button", { name: "Desvincular: imagen 1" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("no está completada o confirmada");
  expect(screen.getByRole("button", { name: `Editar ${label}` })).toBeDisabled();
  expect(screen.getByRole("button", { name: `Ver ${label} ${activity.title}` })).toBeDisabled();
  await user.click(within(screen.getByRole("navigation", { name: "Gestión del establecimiento" })).getByRole("link", { name: "Información" }));
  const dialog = await screen.findByRole("alertdialog"); expect(within(dialog).getByRole("button", { name: "Descartar y salir" })).toBeDisabled();
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  await user.click(screen.getByRole("button", { name: "Consultar estado de las imágenes" }));
  await screen.findByText(/Galería consultada/u);
  expect(screen.getByRole("button", { name: `Editar ${label}` })).toBeEnabled();
  expect(fetch.mock.calls.filter(([path, options]) => path === gallery && options.method === "PUT")).toHaveLength(1);
});

it.each(["event", "ride"])("no asocia si %s deja de pertenecer al contexto durante la subida", async type => {
  let moved = false;
  const { user, fetch } = await setup(type, { handler: path => {
    if (path === uploads) { moved = true; return Response.json(uploaded, { status: 201 }); }
    if (moved && path.startsWith("/api/v1/establishments/7/") && path.endsWith("/21")) return problem(404);
  } });
  await upload(user); expect(await screen.findByRole("alert")).toHaveTextContent("Ya no tienes permiso");
  expect(fetch.mock.calls.some(([, options]) => options.method === "PUT")).toBe(false);
  expect(screen.queryByLabelText("Nueva imagen")).not.toBeInTheDocument(); expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it.each(["event", "ride"])("muestra vacío y permite reintentar una consulta fallida de %s", async type => {
  let fail = true; const { user, label } = await setup(type, { items: [], handler: path => path.endsWith("/images") && fail ? problem(503) : null });
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar las imágenes"); fail = false;
  await user.click(screen.getByRole("button", { name: "Reintentar galería" }));
  expect(await screen.findByText("No hay imágenes asociadas.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: `Editar ${label}` }));
  expect(screen.getByLabelText("Nueva imagen")).toBeDisabled();
  const title = screen.getByLabelText("Título"); fireEvent.change(title, { target: { value: "Borrador conservado" } });
  expect(title).toHaveValue("Borrador conservado");
});

it.each([["event", 401], ["ride", 403]])("gestiona pérdida de sesión o permiso en %s (%i)", async (type, status) => {
  const { user } = await setup(type, { handler: (path, options) => path.endsWith("/images") && options.method === "PUT" ? problem(status) : null });
  await user.click(await screen.findByRole("button", { name: "Desvincular: imagen 1" }));
  if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
  else await waitFor(() => expect(screen.queryByLabelText("Nueva imagen")).not.toBeInTheDocument());
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(document.body).not.toHaveTextContent("private-marker");
});

it("cancela una intención de carga si cambia la asignación del gestor mientras obtiene CSRF", async () => {
  let finish; const { user, fetch } = await setup("event", { handler: path => path === "/api/v1/auth/csrf" ? new Promise(resolve => { finish = resolve; }) : null });
  await upload(user); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { client.setQueryData(["auth", "session"], { authenticated: true, user: { ...manager, managedEstablishmentId: "8" } }); });
  await act(async () => finish(Response.json({ csrfToken: token })));
  expect(fetch.mock.calls.some(([path]) => path === uploads)).toBe(false);
  await waitFor(() => expect(screen.queryByLabelText("Nueva imagen")).not.toBeInTheDocument()); expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
