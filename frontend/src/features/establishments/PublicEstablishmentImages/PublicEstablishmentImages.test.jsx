import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { makeEstablishmentDetail } from "../../../../tests/fixtures/establishment.js";
import { publicImagesKey } from "../../../components/PublicImageGallery/publicImages.js";

const first = makeEstablishmentDetail(), second = makeEstablishmentDetail({ id: "2", tradeName: "Segundo local" });
const base = `/api/v1/establishments/${first.id}/images`;
const images = [{ fileId: "9007199254740993", isPrimary: false, sortOrder: 2 }, { fileId: "8", isPrimary: true, sortOrder: 9 }];
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
function setup({ path = "/establecimientos", items = images, handler, prepare } = {}) {
  client = new QueryClient(); client.setQueryData(["auth", "session"], { authenticated: false, user: null }); prepare?.(client);
  const fetch = vi.fn(async (url, options = {}) => {
    const result = await handler?.(url, options); if (result) return result;
    if (url === "/api/v1/establishments") return Response.json({ items: [first, second] });
    if (url === `/api/v1/establishments/${first.id}`) return Response.json(first);
    if (url === "/api/v1/establishments/2") return Response.json(second);
    if (url === base) return Response.json({ items });
    if (url === "/api/v1/establishments/2/images") return Response.json({ items: [] });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return fetch;
}
const detailPath = `/establecimientos/${first.id}`;
const src = fileId => `/api/v1/images/${fileId}/content?resourceType=establishment&resourceId=${first.id}`;

it("mantiene los marcadores del listado y la presentación de la ficha con una galería vacía", async () => {
  const fetch = setup({ items: [] });
  await screen.findByRole("list", { name: "Establecimientos" });
  await waitFor(() => expect(client.getQueryState(publicImagesKey("establishment", first.id)).status).toBe("success"));
  expect(screen.getAllByText("Sin imagen")).toHaveLength(2);
  await userEvent.setup().click(screen.getByRole("link", { name: `Ver establecimiento: ${first.tradeName}` }));
  expect(await screen.findByRole("heading", { name: "Más que un café" })).toBeVisible();
  expect(screen.queryByRole("region", { name: `Imágenes de ${first.tradeName}` })).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: first.tradeName }).querySelector("picture img")).toBeNull();
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(1);
});

it.each([true, false])("elige la principal cuando existe (%s) y conserva el orden en la ficha", async principal => {
  const items = images.map(image => ({ ...image, isPrimary: principal && image.isPrimary })), fetch = setup({ items });
  expect(await screen.findByRole("img")).toHaveAttribute("src", src(principal ? "8" : images[0].fileId) + "&variant=thumbnail");
  expect(screen.getByRole("img")).toHaveAttribute("alt", `${principal ? "Imagen principal" : "Imagen"} de ${first.tradeName}`);
  const user = userEvent.setup(); await user.click(screen.getByRole("link", { name: `Ver establecimiento: ${first.tradeName}` }));
  const gallery = await screen.findByRole("list", { name: `Imágenes de ${first.tradeName}` });
  const background = screen.getByRole("region", { name: first.tradeName }).querySelector("picture img");
  if (principal) {
    expect(background).toHaveAttribute("src", src("8"));
    expect(background).toHaveAttribute("alt", "");
  } else {
    expect(background).toBeNull();
  }
  const photos = [...gallery.querySelectorAll("img")];
  expect(photos.map(image => image.getAttribute("src"))).toEqual((principal ? [...items].reverse() : items).map(image => src(image.fileId)));
  expect(photos.map(image => image.getAttribute("alt"))).toEqual([
    `${principal ? "Imagen principal" : "Imagen 1"} de ${first.tradeName}`, `Imagen 2 de ${first.tradeName}`,
  ]);
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(1);
  await user.click(screen.getByRole("link", { name: /Volver a establecimientos/u }));
  expect(await screen.findByRole("heading", { name: first.tradeName })).toBeVisible();
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(1);
});

it("consulta asociaciones anónimamente sin reutilizar la galería privada de un administrador", async () => {
  const fetch = setup({ handler: url => url === base ? problem(404) : null, prepare: client => {
    client.setQueryData(["auth", "session"], { authenticated: true, user: { id: "5", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null } });
    client.setQueryData(["private", "establishment-gallery", "5", first.id], [{ fileId: "777", isPrimary: true, sortOrder: 0 }]);
  } });
  await waitFor(() => expect(client.getQueryState(publicImagesKey("establishment", first.id)).status).toBe("error"));
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(fetch.mock.calls.find(([url]) => url === base)[1]).toMatchObject({ credentials: "omit", cache: "no-store", headers: { Accept: "application/json" } });
  expect(document.body).not.toHaveTextContent("private-marker");
  expect(client.getQueryData(publicImagesKey("establishment", first.id))).toBeUndefined();
});

it.each([
  { items: [{ ...images[0], storageLocator: "private-marker" }] },
  { items: [{ ...images[0], associationProof: "private-marker" }] },
  { items: [{ ...images[0], fileId: "../private" }] },
  { items: [...images].reverse() }, { items: [images[0], images[0]] },
])("rechaza referencias inválidas o datos privados sin afectar al catálogo", async data => {
  setup({ handler: url => url === base ? Response.json(data) : null });
  await waitFor(() => expect(client.getQueryState(publicImagesKey("establishment", first.id)).status).toBe("error"));
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: first.tradeName })).toBeVisible();
  expect(screen.getByRole("button", { name: "Buscar cerca de mí" })).toBeEnabled(); expect(document.body).not.toHaveTextContent("private-marker");
});

it("un fallo de fotografía mantiene enlaces y proximidad y permite recuperarla al abrir la ficha", async () => {
  setup(); const image = await screen.findByRole("img"); fireEvent.error(image);
  expect(image).not.toBeInTheDocument(); expect(screen.getAllByText("Sin imagen")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Buscar cerca de mí" })).toBeEnabled();
  await userEvent.setup().click(screen.getByRole("link", { name: `Ver establecimiento: ${first.tradeName}` }));
  expect(await screen.findByRole("img", { name: `Imagen principal de ${first.tradeName}` })).toHaveAttribute("src", src("8"));
  await userEvent.setup().click(screen.getByRole("button", { name: "Ver fotografía siguiente" }));
  const firstImage = screen.getByRole("img", { name: `Imagen 2 de ${first.tradeName}` }); fireEvent.error(firstImage);
  expect(firstImage).not.toBeInTheDocument();
  expect(screen.getByText("Sin imagen")).toBeVisible();
  await userEvent.setup().click(screen.getByRole("button", { name: "Ver fotografía anterior" }));
  expect(screen.getByRole("img", { name: `Imagen principal de ${first.tradeName}` })).toBeVisible();
});

it.each([404, 503])("recupera una consulta de imágenes fallida (%i) al cambiar de vista", async status => {
  let failing = true; const fetch = setup({ handler: url => url === base && failing ? problem(status) : null });
  await waitFor(() => expect(client.getQueryState(publicImagesKey("establishment", first.id)).status).toBe("error"));
  expect(screen.getByRole("heading", { name: first.tradeName })).toBeVisible(); failing = false;
  await userEvent.setup().click(screen.getByRole("link", { name: `Ver establecimiento: ${first.tradeName}` }));
  expect(await screen.findByRole("list", { name: `Imágenes de ${first.tradeName}` })).toBeVisible();
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(2);
});

it("muestra imágenes aunque no exista descripción del establecimiento", async () => {
  const fetch = setup({ path: detailPath, handler: url => url === `/api/v1/establishments/${first.id}` ? Response.json({ ...first, description: null }) : null });
  expect(await screen.findByRole("list", { name: `Imágenes de ${first.tradeName}` })).toBeVisible();
  const hero = screen.getByRole("region", { name: first.tradeName });
  const background = hero.querySelector("picture img");
  expect(background).toHaveAttribute("src", src("8"));
  expect(fetch.mock.calls.filter(([url]) => url === base)).toHaveLength(1);
  fireEvent.error(background);
  expect(background).toHaveAttribute("hidden");
  expect(within(hero).getByRole("heading", { name: first.tradeName })).toBeVisible();
  expect(screen.getByRole("img", { name: `Imagen principal de ${first.tradeName}` })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Más que un café" })).toBeVisible();
});

it("retira imágenes cacheadas si una actualización de asociaciones confirma un 404", async () => {
  let inactive = false; setup({ path: detailPath, handler: url => url === base && inactive ? problem(404) : null });
  await screen.findByRole("img", { name: `Imagen principal de ${first.tradeName}` }); inactive = true;
  await act(async () => { await client.invalidateQueries({ queryKey: publicImagesKey("establishment", first.id) }); });
  await waitFor(() => expect(screen.queryAllByRole("img")).toHaveLength(0));
  expect(screen.queryByRole("region", { name: `Imágenes de ${first.tradeName}` })).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: first.tradeName }).querySelector("picture img")).toBeNull();
  expect(screen.getByRole("heading", { level: 1, name: first.tradeName })).toBeVisible();
});

it("descarta respuestas tardías y no muestra imágenes de otro establecimiento", async () => {
  let finish; setup({ path: detailPath, handler: url => url === base ? new Promise(resolve => { finish = resolve; }) : null });
  await screen.findByRole("heading", { level: 1, name: first.tradeName }); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { await router.navigate("/establecimientos/2"); });
  expect(await screen.findByRole("heading", { level: 1, name: second.tradeName })).toBeVisible();
  await act(async () => finish(Response.json({ items: images })));
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(client.getQueryData(publicImagesKey("establishment", first.id))).toBeUndefined();
});

it("una ficha no pública no inicia consultas de sus imágenes", async () => {
  const fetch = setup({ path: detailPath, handler: url => url === `/api/v1/establishments/${first.id}` ? problem(404) : null });
  expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url === base)).toBe(false); expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
