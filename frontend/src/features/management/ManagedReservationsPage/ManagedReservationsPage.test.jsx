import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { loginReturnPath } from "../../auth/auth.js";
import { managedReservationsOptions } from "../managedReservations.js";
const actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const admin = { id: "9", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const base = "/api/v1/establishments/7/reservations";
const row = { id: "9007199254740993", resourceType: "event", resourceId: "11", establishmentId: "6", resourceTitle: "Evento", startsAt: "2030-01-03T12:00:00Z", endsAt: "2030-01-03T14:00:00Z", status: "confirmed", creditsSpent: 12, confirmedAt: "2026-11-10T12:00:00Z", cancelledAt: null, cancellationOrigin: null, canCancel: false, canCancelAdministratively: true, participant: { id: "5", name: "Eva", lastName: "Prueba" } };
const activity = (type, id, title, cancelled = false) => ({ type, id, title, establishmentId: "7", establishmentName: "Local", startsAt: "2030-01-03T12:00:00Z", expectedEndAt: "2030-01-03T14:00:00Z", cancelled, publicationStatus: "published" });
const resourcePage = (items, page = 1, hasNextPage = false) => Response.json({ items, pagination: { page, pageSize: 20, hasNextPage } });
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
const response = (items = [row], page = 1, hasNextPage = false) => Response.json({ items, pagination: { page, pageSize: 20, hasNextPage } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); });
afterEach(() => { client.clear(); vi.unstubAllGlobals(); });
function setup(handler, sessionActor = actor, path = "/gestion/establecimientos/7/reservas") {
  const fetch = vi.fn(async (url, options) => { if (url === "/api/v1/auth/session") return Response.json({ authenticated: true, user: sessionActor });
    const result = await handler?.(url, options); if (result) return result;
    if (url.startsWith(base + "?")) return response();
    if (url === `${base}/${row.id}`) return Response.json({ ...row, participant: { ...row.participant, email: null, phone: null } });
    if (url.startsWith("/api/v1/establishments/7/events?")) return resourcePage([activity("event", "11", "Evento")]);
    if (url.startsWith("/api/v1/establishments/7/organized-rides?")) return resourcePage([activity("ride", "9007199254740993", "Salida")]);
    return problem(404); });
  vi.stubGlobal("fetch", fetch); const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return { fetch, router };
}
it.each([actor, admin])("consulta tipos, participante, plazos y navegación para $administrativeRole", async sessionActor => {
  setup(url => url.startsWith(base + "?") ? response([row, { ...row, id: "2", resourceType: "ride", resourceTitle: "Salida" }, { ...row, id: "3", resourceType: "parking", resourceTitle: null }]) : null, sessionActor);
  expect(await screen.findByText("Evento · Evento")).toBeVisible(); expect(screen.getByText("Salida organizada · Salida")).toBeVisible();
  const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
  expect(nav.getAllByRole("link")).toHaveLength(8);
  expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", "/gestion/establecimientos/7/reservas");
  expect(nav.getByRole("link", { name: "Créditos promocionales" })).toHaveAttribute("href", "/gestion/establecimientos/7/creditos");
  expect(within(screen.getByRole("list", { name: "Reservas del establecimiento" })).getByText("Aparcamiento · Bloque 11")).toBeVisible();
  expect(screen.getAllByText("Eva Prueba")).toHaveLength(3);
  const trigger = screen.getByRole("button", { name: `Ver reserva ${row.id}` });
  expect(within(trigger).getByText("03/01/2030 13:00")).toBeVisible();
  expect(within(trigger).getByText("12 créditos consumidos")).toBeVisible();
  await user.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: `Reserva ${row.id}` });
  expect(await within(dialog).findByText("Eva Prueba")).toBeVisible();
  expect(within(dialog).getAllByText("No disponible")).toHaveLength(2);
  expect(within(dialog).getByText("03/01/2030 13:00")).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Cancelar reserva" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
  expect(trigger).toHaveFocus();
});
it("shows a padded parking identifier and explains when administrative cancellation is unavailable", async () => {
  const parking = { ...row, id: "7", resourceType: "parking", resourceId: "5", resourceTitle: null, canCancelAdministratively: false };
  setup(url => url.startsWith(base + "?") ? response([parking]) : url === `${base}/7`
    ? Response.json({ ...parking, participant: { ...parking.participant, email: null, phone: null } }) : null);
  await user.click(await screen.findByRole("button", { name: "Ver reserva 7" }));
  const dialog = await screen.findByRole("dialog", { name: "Reserva 007" });
  expect(await within(dialog).findByText("Aparcamiento · Bloque 005")).toBeVisible();
  expect(within(dialog).getByText("La cancelación administrativa no está disponible para esta reserva.")).toBeVisible();
  expect(within(dialog).queryByRole("button", { name: "Cancelar reserva" })).not.toBeInTheDocument();
});
it("aplica filtros conjuntos y vuelve a la primera página sin mezclar datos", async () => {
  const { fetch } = setup(url => { if (!url.startsWith(base + "?")) return null; if (url.includes("page=2")) return response([{ ...row, id: "2", resourceTitle: "Anterior" }], 2);
    if (url.includes("resourceType=ride")) return response([{ ...row, id: "3", resourceType: "ride", resourceTitle: "Filtrada" }]);
    if (url.startsWith(base + "?")) return response([row], 1, true); });
  await screen.findByText("Evento · Evento"); await user.click(screen.getByRole("button", { name: "Siguiente" })); await screen.findByText("Evento · Anterior");
  await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "ride");
  await screen.findByRole("option", { name: "Salida" });
  await user.selectOptions(screen.getByLabelText("Recurso"), "9007199254740993");
  expect(await screen.findByText("Salida organizada · Filtrada")).toBeVisible();
  expect(screen.queryByText("Evento · Anterior")).not.toBeInTheDocument(); expect(screen.getByText("Página 1")).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url.includes("resourceType=ride&resourceId=9007199254740993"))).toBe(true);
});
it("loads every resource page, includes historical cancelled items and clears the effective filter on type change", async () => {
  const { fetch } = setup(url => {
    if (url.startsWith("/api/v1/establishments/7/events?")) return url.includes("page=2")
      ? resourcePage([activity("event", "12", "Histórico", true)], 2)
      : resourcePage([activity("event", "11", "Actual")], 1, true);
    if (url.startsWith(base + "?")) return response();
  });
  await screen.findByText("Evento · Evento");
  await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "event");
  expect(await screen.findByRole("option", { name: "Histórico · Cancelado" })).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url.includes("/events?page=2&pageSize=20"))).toBe(true);
  await user.selectOptions(screen.getByLabelText("Recurso"), "12");
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.includes("resourceType=event&resourceId=12"))).toBe(true));
  await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "ride");
  expect(screen.getByLabelText("Recurso")).toHaveValue("");
  await waitFor(() => expect(fetch.mock.calls.filter(([url]) => url.startsWith(base + "?") && !url.includes("resourceType")).length).toBeGreaterThan(1));
  await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "");
  expect(screen.getByLabelText("Recurso")).toBeDisabled();
});
it("does not offer partial options when a resource page fails and allows retry", async () => {
  let fails = true;
  setup(url => {
    if (!url.startsWith("/api/v1/establishments/7/events?")) return null;
    if (url.includes("page=2")) return fails ? problem(503) : resourcePage([activity("event", "12", "Otro")], 2);
    return resourcePage([activity("event", "11", "Primero")], 1, true);
  });
  await screen.findByText("Evento · Evento");
  await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "event");
  expect(await screen.findByText("No se han podido cargar los recursos.")).toBeVisible();
  expect(screen.queryByRole("option", { name: "Primero" })).not.toBeInTheDocument();
  fails = false; await user.click(screen.getByRole("button", { name: "Reintentar recursos" }));
  expect(await screen.findByRole("option", { name: "Otro" })).toBeVisible();
});
it("offers historical cancelled parking blocks with their identifier and Madrid interval", async () => {
  setup(url => url === "/api/v1/establishments/7/parking-blocks" ? Response.json({ items: [{ id: "12", establishmentId: "7",
    startsAt: "2020-01-03T12:00:00Z", endsAt: "2020-01-03T14:00:00Z", capacity: 4, availablePlaces: 4, creditCost: 0, cancelled: true, acceptingReservations: false }] }) : null);
  await screen.findByText("Evento · Evento"); await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "parking");
  expect(await screen.findByRole("option", { name: "Bloque 012 · 03/01/2020 13:00 – 03/01/2020 15:00 · Cancelado" })).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Recurso"), "12");
});
it("muestra vacío y recupera errores de consulta sin revelar datos", async () => {
  let calls = 0; setup(url => url.startsWith(base + "?") ? ++calls === 1 ? problem(503) : response([]) : null);
  expect(await screen.findByRole("alert")).not.toHaveTextContent("private-marker"); await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("No hay reservas para esta consulta.")).toBeVisible();
  expect(screen.getByLabelText("Recurso")).toBeDisabled();
});
it("restringe gestor ajeno y usuario ordinario, pero permite administrador", async () => {
  const ordinary = { ...actor, administrativeRole: null, managedEstablishmentId: null }; const { fetch } = setup(null, ordinary);
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch.mock.calls.some(([url]) => url.startsWith(base))).toBe(false);
  expect(loginReturnPath("?returnTo=%2Fgestion%2Festablecimientos%2F7%2Freservas", actor)).toBe("/gestion/establecimientos/7/reservas");
  expect(loginReturnPath("?returnTo=%2Fgestion%2Festablecimientos%2F8%2Freservas", actor)).toBe("/cuenta");
  expect(loginReturnPath("?returnTo=%2Fgestion%2Festablecimientos%2F8%2Freservas", admin)).toBe("/gestion/establecimientos/8/reservas");
});
it("permite la consulta al administrador y separa las claves por usuario y establecimiento", async () => {
  setup(null, admin); expect(await screen.findByText("Evento · Evento")).toBeVisible();
  expect(managedReservationsOptions("9", "7", 1, null).queryKey).not.toEqual(managedReservationsOptions("8", "7", 1, null).queryKey);
  expect(managedReservationsOptions("9", "7", 1, null).queryKey).not.toEqual(managedReservationsOptions("9", "8", 1, null).queryKey);
});
it("rechaza participantes con información adicional en el listado", async () => {
  setup(url => url.startsWith(base + "?") ? response([{ ...row, participant: { ...row.participant, email: "private-marker" } }]) : null);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido consultar las reservas.");
  expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
});
it("oculta resultados tras un 403 y no revela reservas con 404", async () => {
  let deny = false; setup(url => url === `${base}/${row.id}` ? problem(404) : url.startsWith(base + "?") && deny ? problem(403) : null);
  await user.click(await screen.findByRole("button", { name: `Ver reserva ${row.id}` })); expect(await screen.findByText("La reserva no está disponible en este establecimiento.")).toBeVisible();
  deny = true; await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
  await user.selectOptions(screen.getByLabelText("Tipo de recurso"), "event");
  await waitFor(() => expect(within(screen.getByLabelText("Recurso")).getByRole("option", { name: "Evento" })).toBeInTheDocument());
  await user.selectOptions(screen.getByLabelText("Recurso"), "11");
  await waitFor(() => expect(screen.queryByText("Evento · Evento")).not.toBeInTheDocument());
  expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
});

it("valida el motivo y confirma la cancelación administrativa una sola vez", async () => {
  let saved = row, writes = 0; const { fetch } = setup(url => {
    if (url === "/api/v1/auth/csrf") return Response.json({ csrfToken: "x".repeat(43) });
    if (url.endsWith("/cancel")) { writes++; saved = { ...row, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "administrative", canCancel: false, canCancelAdministratively: false }; return Response.json({ ...saved, participant: { ...saved.participant, email: null, phone: null } }); }
    if (url.startsWith(base + "?")) return response([saved]);
    if (url === `${base}/${row.id}`) return Response.json({ ...saved, participant: { ...saved.participant, email: null, phone: null } });
  });
  await user.click(await screen.findByRole("button", { name: `Ver reserva ${row.id}` })); await user.click(await screen.findByRole("button", { name: "Cancelar reserva" }));
  const confirmation = screen.getByRole("dialog", { name: `Cancelar reserva ${row.id}` });
  expect(confirmation).toHaveTextContent("¿Confirmas la cancelación de esta reserva? Esta acción es irreversible.");
  expect(confirmation).toHaveTextContent("12 créditos del consumo histórico");
  expect(confirmation).not.toHaveTextContent("Eva Prueba");
  expect(screen.getByLabelText("Motivo opcional").tagName).toBe("TEXTAREA"); await user.type(screen.getByLabelText("Motivo opcional"), "   ");
  await user.click(screen.getByRole("button", { name: "Cancelar", exact: true })); expect(screen.getByText(/motivo no vacío/u)).toBeVisible(); expect(writes).toBe(0);
  await user.clear(screen.getByLabelText("Motivo opcional")); await user.type(screen.getByLabelText("Motivo opcional"), "Gestión"); await user.dblClick(screen.getByRole("button", { name: "Cancelar", exact: true }));
  await waitFor(() => expect(writes).toBe(1)); expect(JSON.parse(fetch.mock.calls.find(([url]) => url.endsWith("/cancel"))[1].body)).toEqual({ reason: "Gestión" });
  expect(await screen.findByText(/Reserva cancelada. El reintegro/u)).toBeVisible();
  await waitFor(() => expect(screen.queryByRole("dialog", { name: `Reserva ${row.id}` })).not.toBeInTheDocument());
});
it("returns from the confirmation without sending and restores focus to the detail action", async () => {
  const { fetch } = setup();
  await user.click(await screen.findByRole("button", { name: `Ver reserva ${row.id}` }));
  const trigger = await screen.findByRole("button", { name: "Cancelar reserva" });
  await user.click(trigger);
  let confirmation = screen.getByRole("dialog", { name: `Cancelar reserva ${row.id}` });
  await user.click(within(confirmation).getByRole("button", { name: "Volver" }));
  expect(screen.queryByRole("dialog", { name: `Cancelar reserva ${row.id}` })).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await user.click(trigger); confirmation = screen.getByRole("dialog", { name: `Cancelar reserva ${row.id}` });
  fireEvent(confirmation, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog", { name: `Cancelar reserva ${row.id}` })).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(fetch.mock.calls.some(([, options]) => options?.method === "POST")).toBe(false);
});
it("mantiene abierto el detalle mientras se confirma la cancelación", async () => {
  let complete;
  setup((url, options) => {
    if (url === "/api/v1/auth/csrf") return Response.json({ csrfToken: "x".repeat(43) });
    if (options?.method === "POST") return new Promise(resolve => { complete = resolve; });
  });
  await user.click(await screen.findByRole("button", { name: `Ver reserva ${row.id}` }));
  await user.click(await screen.findByRole("button", { name: "Cancelar reserva" }));
  await user.click(screen.getByRole("button", { name: "Cancelar", exact: true }));
  await waitFor(() => expect(complete).toBeTypeOf("function"));
  const dialog = screen.getByRole("dialog", { name: `Reserva ${row.id}` });
  const confirmation = screen.getByRole("dialog", { name: `Cancelar reserva ${row.id}` });
  expect(within(confirmation).getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
  fireEvent(dialog, new Event("cancel", { cancelable: true })); expect(dialog).toBeVisible();
  fireEvent(confirmation, new Event("cancel", { cancelable: true })); expect(confirmation).toBeVisible();
  const cancelled = { ...row, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "administrative", canCancel: false, canCancelAdministratively: false, participant: { ...row.participant, email: null, phone: null } };
  await act(async () => complete(Response.json(cancelled)));
  expect(await screen.findByText(/Reserva cancelada\. El reintegro/u)).toBeVisible();
});
it("comprueba tras conflicto y no reenvía automáticamente", async () => {
  let saved = row, writes = 0; setup((url, options) => {
    if (url === "/api/v1/auth/csrf") return Response.json({ csrfToken: "x".repeat(43) });
    if (options?.method === "POST") { writes++; saved = { ...row, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "user", canCancelAdministratively: false }; return problem(409); }
    if (url.startsWith(base + "?")) return response([saved]);
    if (url === `${base}/${row.id}`) return Response.json({ ...saved, participant: { ...saved.participant, email: null, phone: null } });
  });
  await user.click(await screen.findByRole("button", { name: `Ver reserva ${row.id}` })); await user.click(await screen.findByRole("button", { name: "Cancelar reserva" }));
  await user.click(screen.getByRole("button", { name: "Cancelar", exact: true })); expect(await screen.findByRole("alert")).toHaveTextContent("plazo ha vencido");
  await user.click(screen.getByRole("button", { name: "Comprobar estado de la reserva" })); expect(await screen.findByText("La consulta muestra la reserva cancelada.")).toBeVisible(); expect(writes).toBe(1);
});
it("keeps the confirmation open after an uncertain result until the persisted state is checked", async () => {
  let writes = 0;
  setup((url, options) => {
    if (url === "/api/v1/auth/csrf") return Response.json({ csrfToken: "x".repeat(43) });
    if (options?.method === "POST") { writes++; throw new TypeError("connection lost"); }
  });
  await user.click(await screen.findByRole("button", { name: `Ver reserva ${row.id}` }));
  await user.click(await screen.findByRole("button", { name: "Cancelar reserva" }));
  await user.click(screen.getByRole("button", { name: "Cancelar", exact: true }));
  const confirmation = screen.getByRole("dialog", { name: `Cancelar reserva ${row.id}` });
  expect(await within(confirmation).findByText(/resultado es incierto/u)).toBeVisible();
  expect(within(confirmation).getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
  await user.click(within(confirmation).getByRole("button", { name: "Comprobar estado de la reserva" }));
  expect(await within(confirmation).findByText(/consulta muestra la reserva confirmada/u)).toBeVisible();
  expect(writes).toBe(1);
});
