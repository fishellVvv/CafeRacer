import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../app/App/routeElements.jsx";
import { publicImagesKey } from "../../components/PublicImageGallery/publicImages.js";

const first = { id: "9007199254740993", name: "Sierra", shortDescription: "Por la sierra",
  geographicArea: "Madrid", approximateDistanceKm: 25.5, estimatedDurationMinutes: 90,
  difficulty: "medium", routeType: "circular", offroadPercentage: 0, hasGpx: true,
  fullDescription: "Descripción del recorrido", points: [
    { id: "3", sortOrder: 0, role: "departure", name: "Inicio", latitude: 40, longitude: -3, establishmentId: "7" },
  ] };
const second = { ...first, id: "2", name: "Costa", fullDescription: null, points: [] };
const base = `/api/v1/routes/${first.id}/images`, detailPath = `/rutas/${first.id}`;
const images = [{ fileId: "9007199254740994", isPrimary: false, sortOrder: 2 }, { fileId: "8", isPrimary: true, sortOrder: 9 }];
const key = publicImagesKey("route", first.id);
const src = (fileId, id = first.id) => `/api/v1/images/${fileId}/content?resourceType=route&resourceId=${id}`;
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
function setup({ path = "/rutas", items = images, handler, prepare } = {}) {
  client = new QueryClient(); client.setQueryData(["auth", "session"], { authenticated: false, user: null }); prepare?.(client);
  const fetch = vi.fn(async (url, options = {}) => {
    const result = await handler?.(url, options); if (result) return result;
    if (url === "/api/v1/routes") return Response.json({ items: [first, second] });
    if (url === `/api/v1/routes/${first.id}`) return Response.json(first);
    if (url === "/api/v1/routes/2") return Response.json(second);
    if (url === base) return Response.json({ items });
    if (url === "/api/v1/routes/2/images") return Response.json({ items: [] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return fetch;
}

it("mantiene los marcadores con una galería vacía y comparte la consulta entre catálogo y ficha", async () => {
  const fetch = setup({ items: [] });
  await screen.findByRole("list", { name: "Rutas publicadas" });
  await waitFor(() => expect(client.getQueryState(key).status).toBe("success"));
  expect(screen.getAllByText("Sin imagen")).toHaveLength(2);
  await userEvent.setup().click(screen.getByRole("link", { name: "Ver ruta: Sierra" }));
  expect(await screen.findByRole("heading", { name: "El recorrido" })).toBeVisible();
  expect(screen.queryByRole("list", { name: "Imágenes de Sierra" })).not.toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(1);
});

it.each([true, false])("prioriza la principal si existe (%s) y conserva orden, textos alternativos y recorrido", async primary => {
  const items = images.map(image => ({ ...image, isPrimary: primary && image.isPrimary })), fetch = setup({ items });
  expect(await screen.findByRole("img")).toHaveAttribute("src", src(primary ? "8" : images[0].fileId) + "&variant=thumbnail");
  expect(screen.getByRole("img")).toHaveAttribute("alt", `${primary ? "Imagen principal" : "Imagen"} de Sierra`);
  const user = userEvent.setup(); await user.click(screen.getByRole("link", { name: "Ver ruta: Sierra" }));
  const gallery = within(await screen.findByRole("list", { name: "Imágenes de Sierra" }));
  const ordered = primary ? [items[1], items[0]] : items;
  const photos = gallery.getAllByRole("img", { hidden: true });
  expect(photos.map(image => image.getAttribute("src"))).toEqual(ordered.map(image => src(image.fileId)));
  expect(photos.map(image => image.getAttribute("alt"))).toEqual(primary
    ? ["Imagen principal de Sierra", "Imagen 2 de Sierra"] : ["Imagen 1 de Sierra", "Imagen 2 de Sierra"]);
  expect(screen.getByText("Descripción del recorrido")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Inicio" })).toBeVisible();
  expect(screen.getByText("40.00000, -3.00000")).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Volver a rutas" }));
  expect(await screen.findByRole("heading", { name: "Rutas para disfrutar" })).toBeVisible();
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(1);
});

it("sustituye fotografías fallidas sin bloquear la navegación y las vuelve a intentar al abrir la ficha", async () => {
  setup(); const image = await screen.findByRole("img"); fireEvent.error(image);
  expect(image).not.toBeInTheDocument(); expect(screen.getAllByText("Sin imagen")).toHaveLength(2);
  await userEvent.setup().click(screen.getByRole("link", { name: "Ver ruta: Sierra" }));
  expect(await screen.findByRole("img", { name: "Imagen principal de Sierra" })).toHaveAttribute("src", src("8"));
  const secondary = screen.getByRole("img", { name: "Imagen 2 de Sierra", hidden: true }); fireEvent.error(secondary);
  expect(secondary).not.toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Imagen principal de Sierra" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Puntos del recorrido" })).toBeVisible();
});

it.each([404, 503])("un error de galería (%i) no bloquea el catálogo y se recupera al abrir la ficha", async status => {
  let failing = true; const fetch = setup({ handler: url => url === base && failing ? problem(status) : null });
  await waitFor(() => expect(client.getQueryState(key).status).toBe("error"));
  expect(screen.getByRole("link", { name: "Ver ruta: Sierra" })).toBeVisible();
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); failing = false;
  await userEvent.setup().click(screen.getByRole("link", { name: "Ver ruta: Sierra" }));
  expect(await screen.findByRole("list", { name: "Imágenes de Sierra" })).toBeVisible();
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(2);
});

it("consulta anónimamente y no utiliza asociaciones de la caché administrativa", async () => {
  const fetch = setup({ handler: url => url === base ? problem(404) : null, prepare: client => {
    client.setQueryData(["auth", "session"], { authenticated: true, user: { id: "5", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null } });
    client.setQueryData(["private", "route-gallery", "5", first.id], [{ fileId: "777", isPrimary: true, sortOrder: 0 }]);
  } });
  await waitFor(() => expect(client.getQueryState(key).status).toBe("error"));
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(client.getQueryData(key)).toBeUndefined();
  expect(fetch.mock.calls.find(([url]) => url === base)[1]).toMatchObject({ credentials: "omit", cache: "no-store", headers: { Accept: "application/json" } });
  expect(document.body).not.toHaveTextContent("private-marker");
});

it.each([
  { items: [{ ...images[0], storageLocator: "private-marker" }] },
  { items: [{ ...images[0], associationProof: "private-marker" }] },
  { items: [{ ...images[0], fileId: "../private-marker" }] },
])("rechaza datos privados o identificadores inválidos sin bloquear la ficha", async data => {
  setup({ path: detailPath, handler: url => url === base ? Response.json(data) : null });
  await waitFor(() => expect(client.getQueryState(key).status).toBe("error"));
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "Sierra" })).toBeVisible();
  expect(screen.queryByRole("list", { name: "Imágenes de Sierra" })).not.toBeInTheDocument(); expect(document.body).not.toHaveTextContent("private-marker");
});

it("actualiza el contenido y retira imágenes cacheadas cuando la galería pierde visibilidad pública", async () => {
  let items = images, withdrawn = false;
  setup({ path: detailPath, handler: url => url === base ? withdrawn ? problem(404) : Response.json({ items }) : null });
  await screen.findByRole("img", { name: "Imagen principal de Sierra" });
  items = [{ fileId: "15", isPrimary: false, sortOrder: 0 }];
  await act(async () => { await client.invalidateQueries({ queryKey: key }); });
  await waitFor(() => expect(screen.getAllByRole("img").map(image => image.getAttribute("src"))).toEqual([src("15")]));
  expect(screen.queryByRole("img", { name: "Imagen principal de Sierra" })).not.toBeInTheDocument();
  withdrawn = true; await act(async () => { await client.invalidateQueries({ queryKey: key }); });
  await waitFor(() => expect(screen.queryAllByRole("img")).toHaveLength(0)); expect(screen.queryByRole("list", { name: "Imágenes de Sierra" })).not.toBeInTheDocument();
});

it("descarta respuestas tardías al cambiar de ruta y no arrastra fotografías de la anterior", async () => {
  let finish; setup({ path: detailPath, handler: url => url === base ? new Promise(resolve => { finish = resolve; }) : null });
  await screen.findByRole("heading", { level: 1, name: "Sierra" }); await waitFor(() => expect(finish).toBeTypeOf("function"));
  expect(screen.getByRole("heading", { name: "Puntos del recorrido" })).toBeVisible();
  await act(async () => { await router.navigate("/rutas/2"); });
  expect(await screen.findByRole("heading", { level: 1, name: "Costa" })).toBeVisible();
  await act(async () => finish(Response.json({ items: images })));
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(client.getQueryData(key)).toBeUndefined();
});

it("reinicia el marcador fallido al cambiar de contexto aunque se reutilice el mismo archivo", async () => {
  setup({ path: detailPath, handler: url => url === "/api/v1/routes/2/images" ? Response.json({ items: [images[0]] }) : null });
  const image = await screen.findByRole("img", { name: "Imagen principal de Sierra" }); fireEvent.error(image);
  await act(async () => { await router.navigate("/rutas/2"); });
  expect(await screen.findByRole("img", { name: "Imagen 1 de Costa" })).toHaveAttribute("src", src(images[0].fileId, "2"));
  expect(screen.queryByRole("img", { name: /Sierra/u })).not.toBeInTheDocument();
});

it("una ruta no pública no inicia consultas de imágenes y una retirada de ficha las oculta", async () => {
  let withdrawn = true;
  const fetch = setup({ path: detailPath, handler: url => url === `/api/v1/routes/${first.id}` && withdrawn ? problem(404) : null });
  expect(await screen.findByRole("heading", { name: "Ruta no disponible" })).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url === base)).toBe(false);
  withdrawn = false; await act(async () => { await client.invalidateQueries({ queryKey: ["routes", "detail", first.id] }); });
  await screen.findByRole("img", { name: "Imagen principal de Sierra" });
  withdrawn = true; await act(async () => { await client.invalidateQueries({ queryKey: ["routes", "detail", first.id] }); });
  expect(await screen.findByRole("heading", { name: "Ruta no disponible" })).toBeVisible();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
