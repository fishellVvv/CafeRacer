import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { makeManagedRoute, makeRouteDetail } from "../../../../tests/fixtures/route.js";
import { makeActivityDetail } from "../../../../tests/fixtures/activity.js";
import { loginPath, loginReturnPath } from "../../auth/auth.js";

const actor = { id: "8", name: "Usuario", administrativeRole: null, managedEstablishmentId: null };
const admin = { ...actor, id: "9", administrativeRole: "general_administrator" }, route = makeRouteDetail({ hasGpx: true });
const endpoint = `/api/v1/routes/${route.id}/gpx`, rideEndpoint = "/api/v1/organized-rides/21/route/gpx";
const headers = { "Content-Type": "application/gpx+xml", "Content-Disposition": 'attachment; filename="ruta.gpx"', "Cache-Control": "no-store" };
const content = () => new Response('<gpx version="1.1" />', { headers });
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, router, create, revoke, clicked;
afterEach(() => { router?.dispose(); client?.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
async function setup({ view = "route", user = actor, hasGpx = true, publicationStatus = "unpublished", handler } = {}) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
    this.querySelector("a, button")?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  create = vi.fn(() => "blob:temporary-download"); revoke = vi.fn(); clicked = [];
  const NativeURL = globalThis.URL;
  vi.stubGlobal("URL", class extends NativeURL { static createObjectURL = create; static revokeObjectURL = revoke; });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { clicked.push({ href: this.href, download: this.download }); });
  client = new QueryClient(); client.setQueryData(["auth", "session"], { authenticated: Boolean(user), user });
  const managed = makeManagedRoute({ hasGpx, publicationStatus, responsibleEstablishmentId: null });
  const fetch = vi.fn(async (path, options = {}) => {
    const response = await handler?.(path, options); if (response) return response;
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: Boolean(user), user });
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [] });
    if (path.endsWith("/images")) return Response.json({ items: [] });
    if (path === `/api/v1/routes/${route.id}`) return Response.json({ ...route, hasGpx });
    if (path === "/api/v1/routes/2") return Response.json(makeRouteDetail({ id: "2", name: "Otra ruta", hasGpx: false }));
    if (path === "/api/v1/organized-rides/21") return Response.json(makeActivityDetail("ride", { route: { ...route, hasGpx } }));
    if (path === "/api/v1/admin/routes") { const { fullDescription, points, ...summary } = managed; void fullDescription; void points; return Response.json({ items: [summary] }); }
    if (path === `/api/v1/admin/routes/${route.id}`) return Response.json(managed);
    if (path === endpoint || path === rideEndpoint) return content();
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch);
  router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [view === "admin" ? "/admin/rutas" : view === "ride" ? "/agenda/salidas/21" : `/rutas/${route.id}`] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const interaction = userEvent.setup();
  if (view === "admin") {
    await interaction.click(await screen.findByRole("button", { name: "Ver ruta Ruta de prueba" }));
    await interaction.click(await screen.findByRole("button", { name: "Gestionar GPX" }));
    await screen.findByRole("dialog", { name: "Gestionar GPX" });
  }
  await screen.findByRole("region", { name: "Descarga GPX" }); return { fetch, user: interaction };
}

it.each(["route", "ride"])("descarga bytes de %s sin CSRF, reservas ni consultas de metadatos adicionales", async view => {
  const { fetch, user } = await setup({ view }); await user.click(screen.getByRole("button", { name: "Descargar GPX" }));
  await screen.findByText("Descarga iniciada.");
  expect(create).toHaveBeenCalledTimes(1); expect(create.mock.calls[0][0].type).toBe("application/gpx+xml");
  expect(clicked).toEqual([{ href: "blob:temporary-download", download: "ruta.gpx" }]); await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:temporary-download"));
  expect(fetch.mock.calls.find(([path]) => path === (view === "ride" ? rideEndpoint : endpoint))[1]).toMatchObject({ credentials: "same-origin", cache: "no-store", redirect: "error", headers: { Accept: "application/gpx+xml, application/problem+json" } });
  expect(fetch.mock.calls.some(([path, options]) => path.includes("csrf") || path.includes("membership") || path.includes("reservations") || options.method === "POST")).toBe(false);
  if (view === "ride") expect(fetch.mock.calls.some(([path]) => path === endpoint)).toBe(false);
  expect(document.body).not.toHaveTextContent("blob:temporary-download");
});

it.each(["unpublished", "published", "withdrawn"])("permite revisión administrativa de %s sin membresía desde IF-30", async publicationStatus => {
  const { fetch, user } = await setup({ view: "admin", user: admin, publicationStatus });
  const form = within(screen.getByRole("form", { name: "Adjuntar o sustituir GPX" }));
  expect(form.getByRole("button", { name: "Guardar" })).toBeDisabled();
  await user.click(form.getByRole("button", { name: "Descargar GPX" })); await screen.findByText("Descarga iniciada.");
  expect(fetch.mock.calls.filter(([path]) => path === endpoint)).toHaveLength(1); expect(create).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls.some(([path]) => path.includes("membership"))).toBe(false);
});

it("explica el acceso anónimo, conserva el retorno seguro y controla foco, tabulación y Escape", async () => {
  const { fetch, user } = await setup({ user: null, handler: path => path === endpoint ? problem(401) : null });
  const button = screen.getByRole("button", { name: "Descargar GPX" }); await user.click(button);
  const dialog = await screen.findByRole("dialog", { name: "Inicia sesión" });
  const close = within(dialog).getByRole("button", { name: "Cancelar" });
  const link = within(dialog).getByRole("link", { name: "Iniciar sesión" });
  expect(loginReturnPath(link.getAttribute("href").split("?")[1], actor)).toBe(`/rutas/${route.id}`);
  expect(link).toHaveFocus();
  await user.click(close); expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); expect(button).toHaveFocus();
  expect(fetch.mock.calls.filter(([path]) => path === endpoint)).toHaveLength(1); expect(create).not.toHaveBeenCalled(); expect(document.body).not.toHaveTextContent("private-marker");
});

it.each(["route", "ride"])("orienta a membresía tras un 403 en %s sin ofrecer bytes", async view => {
  const { user } = await setup({ view, user: view === "ride" ? admin : actor, handler: path => path === (view === "ride" ? rideEndpoint : endpoint) ? problem(403) : null });
  await user.click(screen.getByRole("button", { name: "Descargar GPX" }));
  const dialog = await screen.findByRole("dialog"); expect(within(dialog).getByRole("link", { name: "Consultar mi membresía" })).toHaveAttribute("href", "/cuenta/membresia");
  expect(dialog).toHaveTextContent("membresía activa"); expect(create).not.toHaveBeenCalled();
});

it.each(["route", "ride", "admin"])("informa de ausencia de GPX en %s sin consultar descarga", async view => {
  const { fetch } = await setup({ view, user: view === "admin" ? admin : actor, hasGpx: false });
  expect(screen.getByText("No hay archivo GPX asociado.")).toBeVisible(); expect(screen.queryByRole("button", { name: "Descargar GPX" })).not.toBeInTheDocument();
  expect(fetch.mock.calls.some(([path]) => path === endpoint || path === rideEndpoint)).toBe(false);
});

it.each([404, 503])("muestra errores %i sin detalles privados y reintenta solo por acción expresa", async status => {
  let failing = true; const { fetch, user } = await setup({ handler: path => path === endpoint && failing ? problem(status) : null });
  await user.click(screen.getByRole("button", { name: "Descargar GPX" })); await screen.findByRole("alert");
  expect(create).not.toHaveBeenCalled(); expect(fetch.mock.calls.filter(([path]) => path === endpoint)).toHaveLength(1); failing = false;
  await user.click(screen.getByRole("button", { name: "Descargar GPX" })); await screen.findByText("Descarga iniciada."); expect(create).toHaveBeenCalledTimes(1);
  expect(document.body).not.toHaveTextContent("private-marker");
});

it.each([
  { ...headers, "Content-Type": "text/html" }, { ...headers, "Content-Disposition": "inline" }, { ...headers, "Cache-Control": "public" },
])("no guarda respuestas con MIME o cabeceras incompatibles", async badHeaders => {
  const { user } = await setup({ handler: path => path === endpoint ? new Response("private-marker", { headers: badHeaders }) : null });
  await user.click(screen.getByRole("button", { name: "Descargar GPX" })); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido descargar");
  expect(create).not.toHaveBeenCalled(); expect(document.body).not.toHaveTextContent("private-marker");
});

it("bloquea descargas simultáneas y descarta bytes al cambiar de ruta", async () => {
  let finish; const { fetch } = await setup({ handler: path => path === endpoint ? new Promise(resolve => { finish = resolve; }) : null });
  const button = screen.getByRole("button", { name: "Descargar GPX" }); fireEvent.click(button); fireEvent.click(button);
  await waitFor(() => expect(finish).toBeTypeOf("function")); expect(fetch.mock.calls.filter(([path]) => path === endpoint)).toHaveLength(1);
  await act(async () => { await router.navigate("/rutas/2"); }); await screen.findByRole("heading", { name: "Otra ruta" });
  await act(async () => finish(content())); expect(create).not.toHaveBeenCalled();
});

it("no entrega bytes a otra sesión si cambia la identidad durante la descarga", async () => {
  let finish; const { user } = await setup({ handler: path => path === endpoint ? new Promise(resolve => { finish = resolve; }) : null });
  await user.click(screen.getByRole("button", { name: "Descargar GPX" }));
  await act(async () => { client.setQueryData(["auth", "session"], { authenticated: true, user: { ...actor, id: "99" } }); });
  await act(async () => finish(content())); expect(create).not.toHaveBeenCalled();
});

it("rechaza retornos de rutas manipulados sin ampliar el destino permitido", () => {
  for (const path of ["/rutas/01", "/rutas/0", "/rutas/9223372036854775808", "/rutas/1/extra", "/rutas/1?download=1", "/rutas/1#x", "//attacker.test/rutas/1", "/rutas/%31", "/rutas/1\n", "/rutas/1\r", "/rutas/1 ", "/rutas/1\0"]) {
    expect(loginPath(path)).toBe("/iniciar-sesion?returnTo=%2Fcuenta"); expect(loginReturnPath("?" + new URLSearchParams({ returnTo: path }), actor)).toBe("/cuenta");
  }
});
