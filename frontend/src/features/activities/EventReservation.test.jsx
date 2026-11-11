import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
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
function setup({ authenticated = true, activity = event, handler } = {}) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const current = authenticated ? session : { authenticated: false, user: null }; client.setQueryData(["auth", "session"], current);
  const fetch = vi.fn(async (path, options = {}) => { const result = await handler?.(path, options); if (result) return result;
    if (path === "/api/v1/auth/session") return Response.json(current); if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path === "/api/v1/events/11") return Response.json(activity); if (path === "/api/v1/credits/me") return Response.json({ balance: 100 }); return problem(404); });
  vi.stubGlobal("fetch", fetch); render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/agenda/eventos/11"]}><App /></MemoryRouter></QueryClientProvider>); return fetch;
}
it("no ofrece reserva para eventos informativos", async () => {
  setup({ activity: { ...event, accessMode: "informational", capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null } });
  expect(await screen.findByText("Informativo")).toBeVisible(); expect(screen.queryByRole("button", { name: /Reservar/u })).not.toBeInTheDocument();
});
it("ofrece inicio de sesión con retorno seguro y no confirma automáticamente", async () => {
  const fetch = setup({ authenticated: false }); const link = await screen.findByRole("link", { name: "Iniciar sesión para reservar" });
  expect(link).toHaveAttribute("href", "/iniciar-sesion?returnTo=%2Fagenda%2Feventos%2F11");
  expect(loginReturnPath("?returnTo=%2Fagenda%2Feventos%2F11", actor)).toBe("/agenda/eventos/11");
  expect(loginReturnPath("?returnTo=%2Fagenda%2Feventos%2F01", actor)).toBe("/cuenta");
  expect(fetch.mock.calls.some(([path]) => path === postUrl)).toBe(false);
});
it.each(["registered_users", "active_members"])("revisa y confirma un evento %s con un solo POST", async mode => {
  const user = userEvent.setup(), pending = Promise.withResolvers(), fetch = setup({ activity: { ...event, accessMode: mode }, handler: (path, options) => path === postUrl && options.method === "POST" ? pending.promise : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" }));
  if (mode === "active_members") expect(screen.getByText(/necesitas una membresía activa/u)).toBeVisible();
  expect(screen.getByText(/Una plaza para Eva. Coste consultado: 12 créditos/u)).toBeVisible();
  await user.dblClick(screen.getByRole("button", { name: "Confirmar una plaza" }));
  await waitFor(() => expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1));
  const options = fetch.mock.calls.find(([path]) => path === postUrl)[1]; expect(options.headers["X-CSRF-Token"]).toBe(token); expect(options.body).toBeUndefined();
  await act(async () => pending.resolve(Response.json(reservation, { status: 201 })));
  expect(await screen.findByRole("heading", { name: "Reserva confirmada · 500" })).toBeVisible(); expect(screen.getByText("Créditos consumidos: 12.")).toBeVisible();
});
it.each([403, 409])( "presenta rechazo %i sin cerrar una sesión válida", async status => {
  const user = userEvent.setup(), fetch = setup({ handler: path => path === postUrl ? problem(status) : null });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" })); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(status === 403 ? /membresía activa/u : /plazas agotadas, reserva duplicada o saldo insuficiente/u);
  expect(client.getQueryData(["auth", "session"]).authenticated).toBe(true); expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1);
});
it("recupera un resultado incierto con listado mixto y paginación sin repetir POST", async () => {
  const user = userEvent.setup(), fetch = setup({ handler: path => {
    if (path === postUrl) return problem(503);
    if (path === "/api/v1/me/reservations?page=1&pageSize=20") return Response.json({ items: [{ ...reservation, id: "501", resourceType: "parking", resourceTitle: null }], pagination: { page: 1, pageSize: 20, hasNextPage: true } });
    if (path === "/api/v1/me/reservations?page=2&pageSize=20") return Response.json({ items: [reservation], pagination: { page: 2, pageSize: 20, hasNextPage: false } });
  } });
  await user.click(await screen.findByRole("button", { name: "Reservar una plaza" })); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("resultado es incierto"); await user.click(screen.getByRole("button", { name: "Comprobar mis reservas" }));
  expect(await screen.findByText(/ausencia de coincidencias/u)).toBeVisible(); expect(screen.queryByText(/Reserva 501:/u)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Página siguiente" })); await user.click(await screen.findByRole("button", { name: "Mostrar reserva localizada 500" }));
  expect(await screen.findByRole("heading", { name: "Reserva confirmada · 500" })).toBeVisible(); expect(fetch.mock.calls.filter(([path]) => path === postUrl)).toHaveLength(1);
});
