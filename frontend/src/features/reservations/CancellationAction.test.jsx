import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import CancellationAction from "./CancellationAction.jsx";
import { anonymousSession, replaceSession } from "../auth/session.js";
import NotificationProvider from "../../app/NotificationProvider/NotificationProvider.jsx";
const actor = { id: "7", name: "Eva", administrativeRole: "general_administrator", managedEstablishmentId: null };
const session = { authenticated: true, user: actor }, token = "x".repeat(43);
const item = { id: "20", resourceType: "parking", resourceId: "3", establishmentId: "4", resourceTitle: null, startsAt: "2099-01-03T12:00:00Z", endsAt: "2099-01-03T14:00:00Z", status: "confirmed", creditsSpent: 0, confirmedAt: "2026-11-10T12:00:00Z", cancelledAt: null, cancellationOrigin: null, canCancel: true };
const managed = { ...item, participant: { id: "8", name: "Otra", lastName: "Persona", email: null, phone: null }, canCancelAdministratively: true };
const problem = status => Response.json({ status, detail: "private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client;
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });
function setup({ reservation = item, establishment, handler, inspect = vi.fn(), access = vi.fn() } = {}) {
  client = new QueryClient(); client.setQueryData(["auth", "session"], session);
  const fetch = vi.fn(async (path, options) => path === "/api/v1/auth/csrf" ? Response.json({ csrfToken: token }) : handler?.(path, options));
  vi.stubGlobal("fetch", fetch); render(<QueryClientProvider client={client}><NotificationProvider><CancellationAction reservation={reservation} actor={actor} establishment={establishment} onInspect={inspect} onAccessError={access} /></NotificationProvider></QueryClientProvider>); return { fetch, access };
}
it("presenta la gratuidad y permite cancelar la revisión sin POST", async () => {
  const user = userEvent.setup(), { fetch } = setup(); await user.click(screen.getByRole("button", { name: "Cancelar reserva" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Reserva gratuita"); await user.click(screen.getByRole("button", { name: "Volver" })); expect(fetch).not.toHaveBeenCalled();
});
it("invalida saldo y disponibilidad tras una cancelación confirmada", async () => {
  const user = userEvent.setup(), cancelled = { ...item, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "user", canCancel: false };
  setup({ handler: () => Response.json(cancelled) });
  for (const key of [["private", "credits", "7", "balance"], ["private", "parking", "7", "availability", "4"], ["activities", "event", "11"]]) client.setQueryData(key, {});
  await user.click(screen.getByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  expect(await screen.findByText(/Reserva cancelada/u)).toBeVisible();
  await waitFor(() => expect(client.getQueryState(["private", "credits", "7", "balance"]).isInvalidated).toBe(true));
  expect(client.getQueryState(["private", "parking", "7", "availability", "4"]).isInvalidated).toBe(true);
  expect(client.getQueryState(["activities", "event", "11"]).isInvalidated).toBe(true);
});
it.each([false, true])("no ofrece cancelación si el indicador propio es %s y el estado no lo permite", async flag => {
  setup({ reservation: { ...item, status: "cancelled", canCancel: flag } }); expect(screen.queryByRole("button", { name: "Cancelar reserva" })).not.toBeInTheDocument();
});
it.each([404, 409])("exige consultar el estado tras un rechazo %i", async status => {
  const user = userEvent.setup(), inspect = vi.fn().mockResolvedValue({ isSuccess: true, data: { ...item, canCancel: false } });
  const { fetch } = setup({ handler: () => problem(status), inspect }); await user.click(screen.getByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  expect(await screen.findByRole("alert")).not.toHaveTextContent("private-marker"); expect(screen.queryByRole("button", { name: "Cancelar reserva" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Comprobar estado de la reserva" })); expect(inspect).toHaveBeenCalledOnce(); expect(fetch.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(1);
});
it("mantiene la intención incierta si la consulta falla y nunca repite el POST", async () => {
  const user = userEvent.setup(), inspect = vi.fn().mockResolvedValue({ isSuccess: false });
  const { fetch } = setup({ handler: () => { throw new TypeError("network"); }, inspect });
  await user.click(screen.getByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("incierto"); await user.click(screen.getByRole("button", { name: "Comprobar estado de la reserva" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido comprobar"); expect(fetch.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(1);
});
it("trata 403 administrativo sin exponer detalles", async () => {
  const user = userEvent.setup(), { access } = setup({ reservation: managed, establishment: "4", handler: () => problem(403) });
  await user.click(screen.getByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  await waitFor(() => expect(access).toHaveBeenCalledWith(403, session)); expect(document.body).not.toHaveTextContent("private-marker");
});
it("limpia la sesión ante un 401 durante la cancelación", async () => {
  const user = userEvent.setup(); setup({ handler: () => problem(401) });
  await user.click(screen.getByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  await waitFor(() => expect(client.getQueryData(["auth", "session"]).authenticated).toBe(false));
});
it("no muestra la acción administrativa cuando su plazo ha vencido", () => {
  setup({ reservation: { ...managed, canCancelAdministratively: false }, establishment: "4" });
  expect(screen.queryByRole("button", { name: "Cancelar reserva" })).not.toBeInTheDocument();
});
it("descarta estado y peticiones privadas al cambiar de sesión", async () => {
  const user = userEvent.setup(); let pending; setup({ handler: () => new Promise(resolve => { pending = resolve; }) });
  await user.click(screen.getByRole("button", { name: "Cancelar reserva" })); await user.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  await waitFor(() => expect(pending).toBeDefined()); await act(async () => { await replaceSession(client, anonymousSession); pending(problem(503)); });
  expect(client.getMutationCache().getAll()).toHaveLength(0);
});
