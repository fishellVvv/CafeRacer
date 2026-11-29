import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import App from "../../app/App/App.jsx";
import { loginReturnPath } from "../auth/auth.js";
const actor = { id: "5", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const session = { authenticated: true, user: actor }, token = "x".repeat(43);
const event = { type: "ride", id: "11", title: "Encuentro", establishmentId: "7", establishmentName: "Local", startsAt: "2099-06-01T10:00:00.000Z", expectedEndAt: "2099-06-01T12:00:00.000Z", cancelled: false, description: "Descripción", participationConditions: null, meetingPoint: "Plaza", route: { id: "8", name: "Ruta", shortDescription: null, fullDescription: null, geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, difficulty: "easy", routeType: "linear", offroadPercentage: null, hasGpx: false, points: [{ id: "21", sortOrder: 1, role: "departure", name: null, latitude: 40, longitude: -3, establishmentId: null }, { id: "22", sortOrder: 2, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null }] }, capacity: 4, creditCost: 12, registrationStartsAt: "2020-01-01T00:00:00Z", registrationEndsAt: "2099-05-31T10:00:00Z", availablePlaces: 3 };
const reservation = { id: "2", resourceType: "ride", resourceId: "11", establishmentId: "7", resourceTitle: event.title, startsAt: event.startsAt, endsAt: event.expectedEndAt, status: "confirmed", creditsSpent: 12, confirmedAt: "2026-11-10T12:00:00.000Z", cancelledAt: null, cancellationOrigin: null, canCancel: true };
const problem = status => Response.json({ status, detail: "privado" }, { status, headers: { "Content-Type": "application/problem+json" } });
const postUrl = "/api/v1/organized-rides/11/reservations"; let client;
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });
function ReturnToRide() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate("/agenda/salidas/11")}>Volver a la salida de prueba</button>;
}
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname + location.search}</output>; }
function setup({ authenticated = true, activity = event, handler, returnControl = false } = {}) {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); this.querySelector("button")?.focus(); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const current = authenticated ? session : { authenticated: false, user: null }; client.setQueryData(["auth", "session"], current);
  const fetch = vi.fn(async (path, options = {}) => { const result = await handler?.(path, options); if (result) return result;
    if (path === "/api/v1/auth/session") return Response.json(current); if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path === "/api/v1/organized-rides/11") return Response.json(activity); if (path === "/api/v1/credits/me") return Response.json({ balance: 100 }); return problem(404); });
  vi.stubGlobal("fetch", fetch); render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/agenda/salidas/11"]}><App /><Location />{returnControl && <ReturnToRide />}</MemoryRouter></QueryClientProvider>); return fetch;
}
it("ofrece inicio de sesión con retorno seguro y no confirma automáticamente", async () => {
  const user = userEvent.setup(), fetch = setup({ authenticated: false }); const trigger = await screen.findByRole("button", { name: "Reservar una plaza" });
  await user.click(trigger); let dialog = screen.getByRole("dialog", { name: "Iniciar sesión para reservar" });
  expect(dialog).toHaveTextContent("Necesitas iniciar sesión para reservar una plaza en esta actividad");
  await user.click(within(dialog).getByRole("button", { name: "Cerrar" })); expect(trigger).toHaveFocus();
  await user.click(trigger); dialog = screen.getByRole("dialog", { name: "Iniciar sesión para reservar" });
  fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true })); expect(trigger).toHaveFocus();
  await user.click(trigger); await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Iniciar sesión" }));
  expect(screen.getByTestId("location")).toHaveTextContent("/iniciar-sesion?returnTo=%2Fagenda%2Fsalidas%2F11");
  expect(loginReturnPath("?returnTo=%2Fagenda%2Fsalidas%2F11", actor)).toBe("/agenda/salidas/11");
  expect(loginReturnPath("?returnTo=%2Fagenda%2Fsalidas%2F01", actor)).toBe("/cuenta");
  expect(fetch.mock.calls.some(([path]) => path === postUrl)).toBe(false);
});
it("presenta las plazas disponibles sobre la capacidad y las condiciones después de la reserva", async () => {
  setup({ activity: { ...event, participationConditions: "Casco obligatorio" } });
  const button = await screen.findByRole("button", { name: "Reservar una plaza" });
  expect(screen.getByText("3/4")).toBeVisible();
  expect(screen.queryByText("Capacidad", { selector: "dt" })).not.toBeInTheDocument();
  const conditions = screen.getByRole("heading", { name: "Condiciones de participación" });
  expect(button.compareDocumentPosition(conditions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText("Casco obligatorio")).toBeVisible();
});
it("muestra las fechas de la salida y de la revisión en hora de Madrid con formato numérico", async () => {
  const user = userEvent.setup(); setup();
  const trigger = await screen.findByRole("button", { name: "Reservar una plaza" });
  expect(screen.getByText("01/06/2099 a las 12:00")).toHaveAttribute("datetime", event.startsAt);
  expect(screen.getByText("01/01/2020 a las 01:00")).toHaveAttribute("datetime", event.registrationStartsAt);
  await user.click(trigger);
  expect(screen.getByRole("dialog")).toHaveTextContent("01/06/2099 a las 12:00 — 01/06/2099 a las 14:00");
  expect(screen.getByRole("dialog")).not.toHaveTextContent("GMT");
});
it("revisa y confirma una salida con un solo POST", async () => {
  const user = userEvent.setup(), pending = Promise.withResolvers(), fetch = setup({ activity: event, handler: (path, options) => path === postUrl && options.method === "POST" ? pending.promise : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  expect(screen.getByText(/cuenta y membresía activa/u)).toBeVisible();
  expect(screen.getByRole("dialog")).toHaveTextContent("Una plaza para Eva. Coste consultado: 12 créditos.");
  await user.dblClick(screen.getByRole("button", { name: "Confirmar una plaza" }));
  await waitFor(() => expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1));
  const options = fetch.mock.calls.find(([path]) => path === postUrl)[1]; expect(options.headers["X-CSRF-Token"]).toBe(token); expect(options.body).toBeUndefined();
  await act(async () => pending.resolve(Response.json(reservation, { status: 201 })));
  expect(await screen.findByRole("heading", { name: "Reserva confirmada" })).toBeVisible(); expect(screen.getByText("Nº: 002")).toBeVisible(); expect(screen.getByText("Créditos consumidos: 12.")).toBeVisible();
  await waitFor(() => {
    expect(fetch.mock.calls.filter(([path]) => path === "/api/v1/organized-rides/11").length).toBeGreaterThan(1);
    expect(fetch.mock.calls.filter(([path]) => path === "/api/v1/credits/me").length).toBeGreaterThan(1);
  });
  expect(screen.getByRole("link", { name: "Consultar mis créditos y movimientos" })).toHaveAttribute("href", "/cuenta/creditos");
});
it("abre y cierra el diálogo de revisión, restaura el foco y no envía ninguna reserva", async () => {
  const user = userEvent.setup(), fetch = setup();
  const trigger = await screen.findByRole("button", { name: "Reservar una plaza" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Revisión de la reserva" });
  expect(within(dialog).getByText(/Las plazas indicadas no garantizan una reserva/u)).toBeVisible();
  expect(within(dialog).queryByRole("button", { name: "Cancelar revisión" })).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Cerrar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); expect(trigger).toHaveFocus();
  await user.click(trigger); fireEvent(screen.getByRole("dialog", { name: "Revisión de la reserva" }), new Event("cancel", { bubbles: false, cancelable: true }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); expect(trigger).toHaveFocus();
  expect(fetch.mock.calls.some(([path]) => path === postUrl)).toBe(false);
});
it.each([403, 409])( "presenta rechazo %i sin cerrar una sesión válida", async status => {
  const user = userEvent.setup(), fetch = setup({ handler: path => path === postUrl ? problem(status) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" })); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(status === 403 ? /membresía estén activas/u : /plazas agotadas, reserva duplicada o saldo insuficiente/u);
  expect(screen.getByRole("link", { name: "Comprobar mis reservas" })).toHaveAttribute("href", "/cuenta/reservas");
  expect(screen.queryByRole("button", { name: "Cerrar revisión" })).not.toBeInTheDocument();
  expect(client.getQueryData(["auth", "session"]).authenticated).toBe(true); expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1);
});
it("requiere membresía también en una salida gratuita", async () => {
  const user = userEvent.setup(); setup({ activity: { ...event, creditCost: 0 }, handler: path => path === postUrl ? problem(403) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Coste consultado: 0 créditos");
  await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/membresía estén activas/u);
});
it("impide confirmar si el saldo consultado es insuficiente", async () => {
  const user = userEvent.setup(), fetch = setup({ handler: path => path === "/api/v1/credits/me" ? Response.json({ balance: 5 }) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  const balance = await screen.findByText("5 créditos");
  expect(balance.className).toContain("insufficient");
  const confirm = screen.getByRole("button", { name: "Confirmar una plaza" });
  expect(confirm).toBeDisabled(); await user.click(confirm);
  expect(fetch.mock.calls.some(([path]) => path === postUrl)).toBe(false);
});
it("aplica la pérdida de sesión ante un 401", async () => {
  const user = userEvent.setup(); setup({ handler: path => path === postUrl ? problem(401) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  await waitFor(() => expect(client.getQueryData(["auth", "session"]).authenticated).toBe(false));
});
it("informa de una salida no disponible sin mostrar detalles internos", async () => {
  const user = userEvent.setup(); setup({ handler: path => path === postUrl ? problem(404) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("La salida ya no está disponible.");
  expect(document.body).not.toHaveTextContent("privado");
});
it("consulta las reservas en el perfil y conserva el resultado incierto al volver sin repetir POST", async () => {
  const user = userEvent.setup(), fetch = setup({ returnControl: true, handler: path => {
    if (path === postUrl) return problem(503);
    if (path === "/api/v1/me/reservations?page=1&pageSize=20") return Response.json({ items: [{ ...reservation, id: "501", resourceType: "event", resourceTitle: "Evento" }], pagination: { page: 1, pageSize: 20, hasNextPage: true } });
    if (path === "/api/v1/me/reservations?page=2&pageSize=20") return Response.json({ items: [reservation], pagination: { page: 2, pageSize: 20, hasNextPage: false } });
  } });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" })); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("resultado es incierto");
  const link = screen.getByRole("link", { name: "Comprobar mis reservas" }); expect(link).toHaveAttribute("href", "/cuenta/reservas");
  expect(screen.queryByRole("button", { name: "Cerrar revisión" })).not.toBeInTheDocument();
  await user.click(link); expect(await screen.findByRole("heading", { name: "Reservas", level: 1 })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Volver a la salida de prueba" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("resultado de la reserva sigue siendo incierto");
  expect(screen.queryByRole("button", { name: "Confirmar una plaza" })).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1);
});
