import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import App from "../../app/App/App.jsx";
import { loginReturnPath } from "../auth/auth.js";
const actor = { id: "5", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const session = { authenticated: true, user: actor }, token = "x".repeat(43);
const event = { type: "event", id: "11", title: "Encuentro", establishmentId: "7", establishmentName: "Local", startsAt: "2099-06-01T10:00:00.000Z", expectedEndAt: "2099-06-01T12:00:00.000Z", cancelled: false, description: "Descripción", accessMode: "registered_users", capacity: 4, creditCost: 12, registrationStartsAt: "2020-01-01T00:00:00Z", registrationEndsAt: "2099-05-31T10:00:00Z", availablePlaces: 3 };
const reservation = { id: "500", resourceType: "event", resourceId: "11", establishmentId: "7", resourceTitle: event.title, startsAt: event.startsAt, endsAt: event.expectedEndAt, status: "confirmed", creditsSpent: 12, confirmedAt: "2026-11-10T12:00:00.000Z", cancelledAt: null, cancellationOrigin: null, canCancel: true };
const problem = status => Response.json({ status, detail: "privado" }, { status, headers: { "Content-Type": "application/problem+json" } });
const postUrl = "/api/v1/events/11/reservations"; let client;
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });
function ReturnToEvent() { const navigate = useNavigate(); return <button onClick={() => navigate("/agenda/eventos/11")}>Volver al evento de prueba</button>; }
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname + location.search}</output>; }
function setup({ authenticated = true, activity = event, handler, returnControl = false } = {}) {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); this.querySelector("button")?.focus(); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const current = authenticated ? session : { authenticated: false, user: null }; client.setQueryData(["auth", "session"], current);
  const fetch = vi.fn(async (path, options = {}) => { const result = await handler?.(path, options); if (result) return result;
    if (path === "/api/v1/auth/session") return Response.json(current); if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path === "/api/v1/events/11") return Response.json(activity); if (path === "/api/v1/credits/me") return Response.json({ balance: 100 }); return problem(404); });
  vi.stubGlobal("fetch", fetch); render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/agenda/eventos/11"]}><App /><Location />{returnControl && <ReturnToEvent />}</MemoryRouter></QueryClientProvider>); return fetch;
}
it("no ofrece reserva para eventos informativos", async () => {
  setup({ activity: { ...event, accessMode: "informational", capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null } });
  expect(await screen.findByText("Informativo")).toBeVisible(); expect(screen.queryByRole("button", { name: /Reservar/u })).not.toBeInTheDocument();
  expect(screen.queryByText("Plazas disponibles")).not.toBeInTheDocument();
  expect(screen.queryByText("Inscripción desde")).not.toBeInTheDocument();
});
it("deshabilita la confirmación del evento con saldo insuficiente", async () => {
  const user = userEvent.setup(), fetch = setup({ handler: path => path === "/api/v1/credits/me" ? Response.json({ balance: 3 }) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  expect((await screen.findByText("3 créditos")).className).toContain("insufficient");
  expect(screen.getByRole("button", { name: "Confirmar una plaza" })).toBeDisabled();
  expect(fetch.mock.calls.some(([path]) => path === postUrl)).toBe(false);
});
it("ofrece inicio de sesión con retorno seguro y no confirma automáticamente", async () => {
  const user = userEvent.setup(), fetch = setup({ authenticated: false }); const trigger = await screen.findByRole("button", { name: "Reservar una plaza" });
  await user.click(trigger); let dialog = screen.getByRole("dialog", { name: "Iniciar sesión para reservar" });
  expect(dialog).toHaveTextContent("Necesitas iniciar sesión para reservar una plaza en esta actividad");
  await user.click(within(dialog).getByRole("button", { name: "Cerrar" })); expect(trigger).toHaveFocus();
  await user.click(trigger); dialog = screen.getByRole("dialog", { name: "Iniciar sesión para reservar" });
  fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true })); expect(trigger).toHaveFocus();
  await user.click(trigger); await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Iniciar sesión" }));
  expect(screen.getByTestId("location")).toHaveTextContent("/iniciar-sesion?returnTo=%2Fagenda%2Feventos%2F11");
  expect(loginReturnPath("?returnTo=%2Fagenda%2Feventos%2F11", actor)).toBe("/agenda/eventos/11");
  expect(loginReturnPath("?returnTo=%2Fagenda%2Feventos%2F01", actor)).toBe("/cuenta");
  expect(fetch.mock.calls.some(([path]) => path === postUrl)).toBe(false);
});
it.each(["registered_users", "active_members"])("revisa y confirma un evento %s con un solo POST", async mode => {
  const user = userEvent.setup(), pending = Promise.withResolvers(), fetch = setup({ activity: { ...event, accessMode: mode }, handler: (path, options) => path === postUrl && options.method === "POST" ? pending.promise : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  const dialog = screen.getByRole("dialog", { name: "Revisión de la reserva" });
  expect(dialog).toHaveTextContent(mode === "active_members" ? "necesitas una cuenta y membresía activa" : "no se requiere membresía");
  expect(dialog).toHaveTextContent("Una plaza para Eva. Coste consultado: 12 créditos");
  await user.dblClick(screen.getByRole("button", { name: "Confirmar una plaza" }));
  await waitFor(() => expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1));
  const options = fetch.mock.calls.find(([path]) => path === postUrl)[1]; expect(options.headers["X-CSRF-Token"]).toBe(token); expect(options.body).toBeUndefined();
  await act(async () => pending.resolve(Response.json(reservation, { status: 201 })));
  expect(await screen.findByRole("heading", { name: "Reserva confirmada" })).toBeVisible(); expect(screen.getByText("Nº: 500")).toBeVisible(); expect(screen.getByText("Créditos consumidos: 12.")).toBeVisible();
});
it.each([403, 409])( "presenta rechazo %i sin cerrar una sesión válida", async status => {
  const user = userEvent.setup(), fetch = setup({ handler: path => path === postUrl ? problem(status) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" })); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(status === 403 ? /membresía activa/u : /plazas agotadas, reserva duplicada o saldo insuficiente/u);
  expect(client.getQueryData(["auth", "session"]).authenticated).toBe(true); expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1);
});
it("consulta el perfil y conserva el resultado incierto sin repetir POST", async () => {
  const user = userEvent.setup(), fetch = setup({ returnControl: true, handler: path => {
    if (path === postUrl) return problem(503);
    if (path === "/api/v1/me/reservations?page=1&pageSize=20") return Response.json({ items: [{ ...reservation, id: "501", resourceType: "parking", resourceTitle: null }], pagination: { page: 1, pageSize: 20, hasNextPage: true } });
    if (path === "/api/v1/me/reservations?page=2&pageSize=20") return Response.json({ items: [reservation], pagination: { page: 2, pageSize: 20, hasNextPage: false } });
  } });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" })); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("resultado es incierto"); await user.click(screen.getByRole("link", { name: "Comprobar mis reservas" }));
  expect(await screen.findByRole("heading", { name: "Reservas", level: 1 })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Volver al evento de prueba" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("sigue siendo incierto");
  expect(screen.queryByRole("button", { name: "Confirmar una plaza" })).not.toBeInTheDocument();
  expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1);
});
