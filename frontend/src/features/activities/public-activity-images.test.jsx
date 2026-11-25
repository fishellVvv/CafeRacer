import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../app/App/routeElements.jsx";
import { publicImagesKey } from "../../components/PublicImageGallery/publicImages.js";
import { makeActivityDetail, activitySummary } from "../../../tests/fixtures/activity.js";

const event = makeActivityDetail(), ride = makeActivityDetail("ride");
const images = [{ fileId: "51", isPrimary: false, sortOrder: 2 }, { fileId: "52", isPrimary: true, sortOrder: 9 }];
const collection = type => type === "event" ? "events" : "organized-rides";
const base = type => `/api/v1/${collection(type)}/21/images`;
const detailPath = type => `/agenda/${type === "event" ? "eventos" : "salidas"}/21`;
const src = (type, fileId) => `/api/v1/images/${fileId}/content?resourceType=${type}&resourceId=21`;
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router;
afterEach(() => { router?.dispose(); client?.clear(); vi.unstubAllGlobals(); });
function setup({ path = "/agenda", items = images, handler, prepare } = {}) {
  client = new QueryClient(); client.setQueryData(["auth", "session"], { authenticated: false, user: null }); prepare?.(client);
  const fetch = vi.fn(async (url, options = {}) => {
    const result = await handler?.(url, options); if (result) return result;
    if (url.startsWith("/api/v1/activities?")) {
      const type = new URL(url, "http://localhost").searchParams.get("type");
      const activities = type === "events" ? [event] : type === "rides" ? [ride] : [event, ride];
      return Response.json({ items: activities.map(activity => ({
        ...activitySummary(activity), description: activity.description, meetingPoint: activity.meetingPoint ?? null,
      })) });
    }
    if (url === "/api/v1/events/21") return Response.json(event);
    if (url === "/api/v1/organized-rides/21") return Response.json(ride);
    if (url === base("event") || url === base("ride")) return Response.json({ items });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return fetch;
}

it("muestra principal en Agenda y conserva filtros, navegación y consultas compartidas por tipo", async () => {
  const fetch = setup(), user = userEvent.setup();
  await screen.findByRole("img", { name: "Imagen principal de Encuentro" });
  expect(screen.getByRole("img", { name: "Imagen principal de Salida" })).toHaveAttribute("src", src("ride", "52") + "&variant=thumbnail");
  await user.click(screen.getByRole("button", { name: "Eventos" }));
  await waitFor(() => expect(screen.queryByRole("link", { name: "Ver salida: Salida" })).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: "Salidas" }));
  await user.click(await screen.findByRole("link", { name: "Ver salida: Salida" }));
  expect(await screen.findByRole("list", { name: "Imágenes de Salida" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Datos de la ruta" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Datos de la salida" })).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url.startsWith("/api/v1/routes/"))).toBe(false);
  await user.click(screen.getByRole("link", { name: "Volver a agenda" }));
  await screen.findByRole("heading", { name: "Próximas actividades" });
  for (const type of ["event", "ride"]) expect(fetch.mock.calls.filter(([url]) => url === base(type))).toHaveLength(1);
});

it.each([["event", true], ["event", false], ["ride", true], ["ride", false]])("muestra orden, textos y principal opcional en %s (%s)", async (type, primary) => {
  const title = type === "event" ? "Encuentro" : "Salida";
  setup({ path: detailPath(type), items: images.map(image => ({ ...image, isPrimary: primary && image.isPrimary })) });
  const gallery = within(await screen.findByRole("list", { name: `Imágenes de ${title}` }));
  const ordered = primary ? [images[1], images[0]] : images;
  expect(gallery.getAllByRole("img", { hidden: true }).map(image => image.getAttribute("src"))).toEqual(ordered.map(image => src(type, image.fileId)));
  expect(gallery.getAllByRole("img", { hidden: true }).map(image => image.getAttribute("alt"))).toEqual(primary
    ? [`Imagen principal de ${title}`, `Imagen 2 de ${title}`] : [`Imagen 1 de ${title}`, `${primary ? "Imagen principal" : "Imagen 2"} de ${title}`]);
  expect(screen.getAllByText("Descripción")[0]).toBeVisible();
});

it.each(["event", "ride"])("mantiene el marcador y la información de %s sin fotografías", async type => {
  setup({ path: detailPath(type), items: [] });
  expect(await screen.findByRole("heading", { name: type === "ride" ? "La salida" : "El evento" })).toBeVisible();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it.each(["event", "ride"])("recupera consultas fallidas y sustituye imágenes rotas de %s sin bloquear navegación", async type => {
  let fail = true; setup({ handler: url => url === base(type) && fail ? problem(503) : null });
  await waitFor(() => expect(client.getQueryState(publicImagesKey(type, "21")).status).toBe("error"));
  const user = userEvent.setup(), title = type === "event" ? "Encuentro" : "Salida"; fail = false;
  await user.click(screen.getByRole("link", { name: `Ver ${type === "event" ? "evento" : "salida"}: ${title}` }));
  const image = await screen.findByRole("img", { name: `Imagen principal de ${title}` }); fireEvent.error(image);
  expect(image).not.toBeInTheDocument(); expect(screen.getByText("Sin imagen")).toBeVisible();
  expect(screen.getByRole("img", { name: `Imagen 2 de ${title}`, hidden: true })).toBeVisible();
  expect(screen.getByRole("link", { name: "Volver a agenda" })).toBeVisible(); expect(document.body).not.toHaveTextContent("private-marker");
});

it.each(["event", "ride"])("no utiliza la sesión ni la caché administrativa para consultar imágenes públicas de %s", async type => {
  const fetch = setup({ path: detailPath(type), handler: url => url === base(type) ? problem(404) : null, prepare: client => {
    client.setQueryData(["auth", "session"], { authenticated: true, user: { id: "9", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null } });
    client.setQueryData(["private", `${type}-gallery`, "9", "21"], images);
  } });
  await waitFor(() => expect(client.getQueryState(publicImagesKey(type, "21")).status).toBe("error"));
  expect(fetch.mock.calls.find(([url]) => url === base(type))[1]).toMatchObject({ credentials: "omit", cache: "no-store" });
  expect(screen.queryByRole("img")).not.toBeInTheDocument(); expect(client.getQueryData(publicImagesKey(type, "21"))).toBeUndefined();
  expect(document.body).not.toHaveTextContent("private-marker");
});

it.each(["event", "ride"])("retira fotografías cacheadas si %s pierde visibilidad de galería", async type => {
  let withdrawn = false; setup({ path: detailPath(type), handler: url => url === base(type) && withdrawn ? problem(404) : null });
  await screen.findByRole("img", { name: /Imagen principal/u }); withdrawn = true;
  await act(async () => { await client.invalidateQueries({ queryKey: publicImagesKey(type, "21") }); });
  await waitFor(() => expect(screen.queryAllByRole("img")).toHaveLength(0));
});

it("descarta respuestas tardías y mantiene separados evento y salida con el mismo identificador", async () => {
  let finish; setup({ path: detailPath("event"), handler: url => url === base("event") ? new Promise(resolve => { finish = resolve; }) : null });
  await screen.findByRole("heading", { level: 1, name: "Encuentro" }); await waitFor(() => expect(finish).toBeTypeOf("function"));
  await act(async () => { await router.navigate(detailPath("ride")); });
  expect(await screen.findByRole("img", { name: "Imagen principal de Salida" })).toHaveAttribute("src", src("ride", "52"));
  await act(async () => finish(Response.json({ items: [{ fileId: "99", isPrimary: true, sortOrder: 0 }] })));
  expect(screen.queryByRole("img", { name: /Encuentro/u })).not.toBeInTheDocument();
  expect(client.getQueryData(publicImagesKey("event", "21"))).toBeUndefined();
});

it.each(["event", "ride"])("no consulta imágenes cuando la ficha de %s no es pública", async type => {
  const fetch = setup({ path: detailPath(type), handler: url => url === `/api/v1/${collection(type)}/21` ? problem(404) : null });
  expect(await screen.findByRole("heading", { name: "Actividad no disponible" })).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url === base(type))).toBe(false); expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
