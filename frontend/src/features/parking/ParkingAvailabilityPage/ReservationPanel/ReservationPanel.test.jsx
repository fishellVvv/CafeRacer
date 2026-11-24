import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../../auth/session.js";
import { creditsKey, movementsKey } from "../../../credits.js";
import { parkingKey } from "../../parking.js";

const actor = { id: "5", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const session = { authenticated: true, user: actor }, token = "x".repeat(43);
const venue = { id: "7", tradeName: "CafeRacer Centro", address: "Calle de prueba", latitude: 40, longitude: -3,
  description: null, services: [] };
const block = { id: "11", establishmentId: "7", startsAt: "2030-06-01T08:00:00.000Z", endsAt: "2030-06-01T09:00:00.000Z",
  capacity: 4, availablePlaces: 4, creditCost: 30, cancelled: false, acceptingReservations: true };
const reservation = { id: "500", resourceType: "parking", resourceId: "11", establishmentId: "7", resourceTitle: null,
  startsAt: block.startsAt, endsAt: block.endsAt, status: "confirmed", creditsSpent: 30,
  confirmedAt: "2026-11-10T12:00:00.000Z", cancelledAt: null, cancellationOrigin: null, canCancel: true };
const postUrl = "/api/v1/parking-blocks/11/reservations", ownUrl = "/api/v1/me/reservations?page=";
const problem = status => Response.json({ status, detail: "private database trace" }, { status, headers: { "content-type": "application/problem+json" } });
let client, user;
function page() {
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/aparcamiento?establecimiento=7"]}>
    <App /><Link to="/no-existe">Salir de prueba</Link><Link to="/aparcamiento?establecimiento=7">Volver de prueba</Link>
  </MemoryRouter></QueryClientProvider>);
}
function http({ handle, items = [block] } = {}) {
  const fetch = vi.fn(async (path, options) => {
    const response = await handle?.(path, options); if (response) return response;
    if (path === "/api/v1/auth/session") return Response.json(session);
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (path === "/api/v1/establishments") return Response.json({ items: [venue] });
    if (path.startsWith("/api/v1/establishments/7/parking-availability?")) return Response.json({ items });
    if (path === "/api/v1/credits/me") return Response.json({ balance: 100 });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}
const posts = fetch => fetch.mock.calls.filter(([path, options]) => path === postUrl && options?.method === "POST");
async function review() { await user.click(await screen.findByRole("button", { name: "Seleccionar bloque 11" })); }
beforeEach(() => { client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }); user = userEvent.setup(); });

describe("IF-18 / R10F01–F02 / explicit parking confirmation with controlled HTTP", () => {
  it.each([30, 0])("reviews and confirms one %i-credit place once, then refreshes availability and personal credits", async cost => {
    const pending = Promise.withResolvers(); let confirmed = false;
    const fetch = http({ items: [{ ...block, creditCost: cost }], handle: (path, options) => {
      if (path === postUrl && options?.method === "POST") return pending.promise;
      if (path === "/api/v1/credits/me") return Response.json({ balance: confirmed ? 100 - cost : 100 });
      if (confirmed && path.includes("parking-availability?")) return Response.json({ items: [{ ...block, creditCost: cost, availablePlaces: 3 }] });
    } });
    client.setQueryData(movementsKey(actor.id, 1), { items: [] });
    page(); await review();
    expect(screen.getByRole("heading", { name: "Revisión de la reserva" })).toBeVisible();
    expect(screen.getByText("CafeRacer Centro · Bloque 11")).toBeVisible();
    expect(screen.getByText(`Una plaza para Eva. Coste consultado: ${cost} créditos.`)).toBeVisible();
    expect(screen.getByText(/10:00.*11:00.*Europe\/Madrid/u)).toBeVisible();
    expect(posts(fetch)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Cancelar revisión" })); expect(posts(fetch)).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Seleccionar bloque 11" })).toHaveFocus();
    await review(); await screen.findByText("Saldo personal actual: 100 créditos.");
    await user.dblClick(screen.getByRole("button", { name: "Confirmar una plaza" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    expect(screen.getByText("Confirmando una plaza…")).toBeVisible();
    expect(screen.queryByText(/Reserva confirmada ·/u)).not.toBeInTheDocument();
    expect(posts(fetch)[0][1]).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": token } });
    expect(posts(fetch)[0][1].body).toBeUndefined();
    confirmed = true;
    await act(async () => pending.resolve(Response.json({ ...reservation, creditsSpent: cost }, { status: 201, headers: { Location: "/api/v1/me/reservations/500" } })));
    expect(await screen.findByRole("heading", { name: "Reserva confirmada · 500" })).toBeVisible();
    await screen.findByText(`Saldo personal actual: ${100 - cost} créditos.`);
    expect(await screen.findByText("3 plazas")).toBeVisible();
    expect(screen.getByText(cost ? "Créditos consumidos: 30." : "Sin consumo de créditos.")).toBeVisible();
    expect(client.getQueryState(movementsKey(actor.id, 1)).isInvalidated).toBe(true);
    expect(screen.queryByRole("button", { name: /cancelar reserva/iu })).not.toBeInTheDocument();
  });

  it("does not offer selection for full, started or cancelled blocks", async () => {
    http({ items: [
      { ...block, availablePlaces: 0, acceptingReservations: false },
      { ...block, id: "12", startsAt: "2020-01-01T08:00:00Z", endsAt: "2020-01-01T09:00:00Z", acceptingReservations: false },
      { ...block, id: "13", cancelled: true, acceptingReservations: false },
    ] });
    page(); await screen.findByRole("list", { name: "Bloques de aparcamiento disponibles" });
    expect(screen.queryByRole("button", { name: /Seleccionar bloque/u })).not.toBeInTheDocument();
  });

  it("shows a safe conflict without claiming success or retrying and allows a fresh explicit selection", async () => {
    const fetch = http({ handle: path => path === postUrl ? problem(409) : undefined });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
    expect(await screen.findByText(/bloque completo o no disponible, reserva duplicada o saldo insuficiente/u)).toBeVisible();
    expect(screen.queryByText("private database trace")).not.toBeInTheDocument();
    expect(screen.queryByText(/Reserva confirmada ·/u)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar revisión y actualizar" }));
    expect(await screen.findByRole("button", { name: "Seleccionar bloque 11" })).toBeEnabled(); expect(posts(fetch)).toHaveLength(1);
  });

  it.each([401, 403])("handles confirmation %i through the existing session boundary and clears private state", async status => {
    const fetch = http({ handle: path => path === postUrl ? problem(status) : undefined });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
    if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión", exact: true });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: parkingKey(actor.id) })).toHaveLength(0));
    expect(client.getQueryCache().findAll({ queryKey: creditsKey(actor.id) })).toHaveLength(0);
    expect(posts(fetch)).toHaveLength(1);
  });

  it.each(["network", "500", "malformed"])("checks paginated own reservations after %s uncertainty without another POST", async failure => {
    const fetch = http({ handle: (path, options) => {
      if (path === postUrl && options?.method === "POST") {
        if (failure === "network") throw new TypeError("Connection lost");
        return failure === "500" ? problem(500) : Response.json({ ...reservation, resourceId: "12" }, { status: 201 });
      }
      if (path === ownUrl + "1&pageSize=20") return Response.json({ items: [{ ...reservation, resourceId: "12" }], pagination: { page: 1, pageSize: 20, hasNextPage: true } });
      if (path === ownUrl + "2&pageSize=20") return Response.json({ items: [reservation], pagination: { page: 2, pageSize: 20, hasNextPage: false } });
    } });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
    expect(await screen.findByText(/El resultado es incierto/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar una plaza" })).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([path]) => path.startsWith(ownUrl))).toBe(false);
    await user.click(screen.getByRole("button", { name: "Comprobar mis reservas" }));
    expect(await screen.findByText(/La ausencia de coincidencias/u)).toBeVisible();
    expect(screen.queryByText(/Reserva 500:/u)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(await screen.findByText("Reserva 500: Confirmada. Consumo histórico: 30 créditos.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Mostrar reserva localizada 500" }));
    expect(await screen.findByRole("heading", { name: "Reserva confirmada · 500" })).toBeVisible();
    expect(posts(fetch)).toHaveLength(1);
    expect(fetch.mock.calls.filter(([path]) => path.startsWith(ownUrl)).map(([path]) => path)).toEqual([ownUrl + "1&pageSize=20", ownUrl + "2&pageSize=20"]);
  });

  it("ignores events and rides with the same resource identifier in mixed own reservations", async () => {
    const fetch = http({ handle: path => {
      if (path === postUrl) return problem(500);
      if (path.startsWith(ownUrl)) return Response.json({ items: [{ ...reservation, id: "501", resourceType: "event", resourceTitle: "Evento" }, { ...reservation, id: "502", resourceType: "ride", resourceTitle: "Salida" }, reservation],
        pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    } });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
    await user.click(await screen.findByRole("button", { name: "Comprobar mis reservas" }));
    expect(await screen.findByText("Reserva 500: Confirmada. Consumo histórico: 30 créditos.")).toBeVisible();
    expect(screen.queryByText(/Reserva 501:/u)).not.toBeInTheDocument(); expect(screen.queryByText(/Reserva 502:/u)).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });

  it("keeps uncertainty after a failed own query and retries only the read, including cancelled history", async () => {
    let reads = 0;
    const fetch = http({ handle: path => {
      if (path === postUrl) return problem(500);
      if (path.startsWith(ownUrl)) return ++reads === 1 ? problem(500) : Response.json({ items: [{ ...reservation, status: "cancelled",
        cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "resource_cancellation", canCancel: false }],
      pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    } });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
    await user.click(await screen.findByRole("button", { name: "Comprobar mis reservas" }));
    expect(await screen.findByText("No se ha podido comprobar el estado persistido.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reintentar consulta" }));
    expect(await screen.findByText("Reserva 500: Cancelada. Consumo histórico: 30 créditos.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Mostrar reserva localizada/u })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar una plaza" })).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });

  it("retains an interrupted submitted intention across SPA navigation and clears it on session replacement", async () => {
    const fetch = http({ handle: (path, options) => path === postUrl ? new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }) : undefined });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar una plaza" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    await user.click(screen.getByRole("link", { name: "Salir de prueba" }));
    await user.click(screen.getByRole("link", { name: "Volver de prueba" }));
    expect(await screen.findByRole("button", { name: "Comprobar mis reservas" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("resultado sigue siendo incierto");
    expect(screen.queryByRole("button", { name: "Confirmar una plaza" })).not.toBeInTheDocument();
    await act(async () => { await replaceSession(client, anonymousSession, { expected: client.getQueryData(sessionKey) }); });
    await screen.findByRole("heading", { name: "Iniciar sesión", exact: true });
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(screen.queryByText(/CafeRacer Centro · Bloque 11/u)).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });
});
