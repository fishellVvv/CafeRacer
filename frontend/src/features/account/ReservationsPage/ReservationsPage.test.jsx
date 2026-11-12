import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession } from "../../auth/session.js";
import { loginReturnPath } from "../../auth/auth.js";

const actor = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const session = { authenticated: true, user: actor };
const reservation = { id: "9007199254740993", resourceType: "ride", resourceId: "11", establishmentId: "7", resourceTitle: "Ruta histórica", startsAt: "2030-01-03T12:00:00Z", endsAt: "2030-01-03T14:00:00Z", status: "confirmed", creditsSpent: 12, confirmedAt: "2026-11-10T12:00:00Z", cancelledAt: null, cancellationOrigin: null, canCancel: true };
const history = (items, page = 1, hasNextPage = false) => ({ items, pagination: { page, pageSize: 20, hasNextPage } });
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/cuenta/reservas"); });
afterEach(() => { client.clear(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
function http(handler) { const fetch = vi.fn(async (path, options) => path === "/api/v1/auth/session" ? Response.json(session) : handler(path, options)); vi.stubGlobal("fetch", fetch); return fetch; }

it("muestra los tres tipos, historial y detalle propio con cancelación disponible", async () => {
  const items = [reservation, { ...reservation, id: "2", resourceType: "event", resourceTitle: "Evento", status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "resource_cancellation", canCancel: false }, { ...reservation, id: "3", resourceType: "parking", resourceTitle: null }];
  const fetch = http(async path => Response.json(path.includes("?page=") ? history(items) : reservation)); page();
  expect(await screen.findByText("Salida organizada · Ruta histórica")).toBeVisible();
  expect(screen.getByText("Evento · Evento")).toBeVisible(); expect(screen.getByRole("heading", { name: "Aparcamiento" })).toBeVisible();
  expect(screen.getByText("Reserva 2 · Cancelada")).toBeVisible();
  await userEvent.setup().click(screen.getByRole("button", { name: `Ver detalle de la reserva ${reservation.id}` }));
  expect(await screen.findByText(/Se encuentra dentro del plazo de cancelación/u)).toBeVisible();
  expect(screen.getByRole("button", { name: "Cancelar reserva" })).toBeVisible();
  expect(fetch.mock.calls.some(([path]) => path === `/api/v1/me/reservations/${reservation.id}`)).toBe(true);
  expect(within(screen.getByRole("navigation", { name: "Navegación de Mi cuenta" })).getByRole("link", { name: "Reservas" })).toHaveAttribute("aria-current", "page");
});
it("pagina el historial sin reordenarlo y permite regresar", async () => {
  http(async path => Response.json(path.includes("page=2") ? history([{ ...reservation, id: "2", resourceTitle: "Anterior" }], 2) : history([reservation], 1, true))); page();
  await screen.findByText("Salida organizada · Ruta histórica"); await userEvent.setup().click(screen.getByRole("button", { name: "Siguiente" }));
  expect(await screen.findByText("Salida organizada · Anterior")).toBeVisible(); await userEvent.setup().click(screen.getByRole("button", { name: "Anterior" }));
  expect(await screen.findByText("Salida organizada · Ruta histórica")).toBeVisible();
});
it("presenta carga, error, reintento y vacío sin exponer detalles", async () => {
  let resolve, retry = false; http(() => retry ? Promise.resolve(Response.json(history([]))) : new Promise(done => { resolve = done; })); page();
  expect(await screen.findByText("Cargando tus reservas…")).toBeVisible(); await act(async () => resolve(problem(500)));
  expect(await screen.findByRole("alert")).not.toHaveTextContent("private-marker"); retry = true;
  await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar reservas" })); expect(await screen.findByText("Todavía no tienes reservas.")).toBeVisible();
});
it("protege el retorno seguro y elimina los datos privados al cambiar de sesión", async () => {
  let pending; http(() => new Promise(resolve => { pending = resolve; })); page(); await screen.findByText("Cargando tus reservas…");
  await act(async () => { await replaceSession(client, anonymousSession); pending(Response.json(history([reservation]))); });
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: ["private"] })).toHaveLength(0));
  expect(screen.queryByText("Ruta histórica")).not.toBeInTheDocument();
  expect(loginReturnPath("?returnTo=%2Fcuenta%2Freservas", actor)).toBe("/cuenta/reservas");
  expect(loginReturnPath("?returnTo=%2Fcuenta%2Freservas%2Fextra", actor)).toBe("/cuenta");
});
it("ofrece acceso desde el resumen personal", async () => {
  window.history.replaceState(null, "", "/cuenta");
  http(async path => path.includes("/me/reservations") ? Response.json(history([reservation])) : problem(500)); page();
  await userEvent.setup().click(await screen.findByRole("link", { name: "Consultar mis reservas" }));
  expect(await screen.findByText("Salida organizada · Ruta histórica")).toBeVisible();
  expect(window.location.pathname).toBe("/cuenta/reservas");
});
it("trata el acceso denegado y una reserva no disponible sin revelar detalles", async () => {
  let denied = true;
  http(async path => path.includes("?page=") ? denied ? problem(403) : Response.json(history([reservation])) : problem(404)); page();
  expect(await screen.findByRole("alert")).not.toHaveTextContent("private-marker");
  denied = false; await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar reservas" }));
  await userEvent.setup().click(await screen.findByRole("button", { name: `Ver detalle de la reserva ${reservation.id}` }));
  expect(await screen.findByText("La reserva no está disponible.")).toBeVisible();
  expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
});
it("limpia la sesión cuando la consulta recibe un 401", async () => {
  http(async () => problem(401)); page();
  await waitFor(() => expect(client.getQueryData(["auth", "session"])?.authenticated).toBe(false));
  expect(screen.queryByText("Ruta histórica")).not.toBeInTheDocument();
});

it("confirma explícitamente una sola cancelación y actualiza el historial", async () => {
  const user = userEvent.setup(), pending = Promise.withResolvers(); let saved = reservation;
  const fetch = http(async (path, options) => {
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: "x".repeat(43) });
    if (options?.method === "POST") return pending.promise;
    return Response.json(path.includes("?page=") ? history([saved]) : saved);
  }); page(); await user.click(await screen.findByRole("button", { name: `Ver detalle de la reserva ${reservation.id}` }));
  await user.click(await screen.findByRole("button", { name: "Cancelar reserva" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("12 créditos"); await user.dblClick(screen.getByRole("button", { name: "Confirmar cancelación" }));
  await waitFor(() => expect(fetch.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(1));
  const call = fetch.mock.calls.find(([, options]) => options?.method === "POST"); expect(call[1].body).toBeUndefined(); expect(call[1].headers["X-CSRF-Token"]).toBe("x".repeat(43));
  saved = { ...reservation, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "user", canCancel: false };
  await act(async () => pending.resolve(Response.json(saved)));
  expect(await screen.findByText(/Reserva cancelada. El reintegro/u)).toBeVisible();
  await waitFor(() => expect(screen.getByText(`Reserva ${reservation.id} · Cancelada`)).toBeVisible());
});
it("consulta el resultado incierto sin repetir el POST", async () => {
  const user = userEvent.setup(); let saved = reservation, posts = 0;
  http(async (path, options) => { if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: "x".repeat(43) });
    if (options?.method === "POST") { posts++; saved = { ...reservation, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "user", canCancel: false }; return problem(503); }
    return Response.json(path.includes("?page=") ? history([saved]) : saved); }); page();
  await user.click(await screen.findByRole("button", { name: `Ver detalle de la reserva ${reservation.id}` }));
  await user.click(await screen.findByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  expect(await screen.findByText(/resultado es incierto/u)).toBeVisible(); await user.click(screen.getByRole("button", { name: "Comprobar estado de la reserva" }));
  expect(await screen.findByText("La consulta muestra la reserva cancelada.")).toBeVisible(); expect(posts).toBe(1);
});
it("no ofrece cancelación fuera de plazo y distingue la gratuidad", async () => {
  const user = userEvent.setup(), free = { ...reservation, creditsSpent: 0 }; let item = { ...free, canCancel: false };
  http(async path => Response.json(path.includes("?page=") ? history([item]) : item)); page();
  await user.click(await screen.findByRole("button", { name: `Ver detalle de la reserva ${reservation.id}` }));
  await screen.findByText(/No se encuentra disponible para cancelación/u); expect(screen.queryByRole("button", { name: "Cancelar reserva" })).not.toBeInTheDocument();
});
