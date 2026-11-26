import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
    if (path.startsWith(ownUrl) && path.endsWith("pageSize=100")) return Response.json({ items: [], pagination: { page: Number(new URLSearchParams(path.split("?")[1]).get("page")), pageSize: 100, hasNextPage: false } });
    return problem(404);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}
const posts = fetch => fetch.mock.calls.filter(([path, options]) => path === postUrl && options?.method === "POST");
async function review() { await user.click(await screen.findByRole("button", { name: "Seleccionar bloque 11" })); await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar reserva" })).toBeEnabled()); }
beforeEach(() => { client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }); user = userEvent.setup(); });

describe("IF-18 / R10F01–F02 / explicit parking confirmation with controlled HTTP", () => {
  it.each([{ cost: 30, balance: 5, disabled: true }, { cost: 0, balance: 0, disabled: false }])("applies the preventive balance check for cost $cost", async ({ cost, balance, disabled }) => {
    const fetch = http({ items: [{ ...block, creditCost: cost }], handle: path => path === "/api/v1/credits/me" ? Response.json({ balance }) : path === postUrl ? Response.json({ ...reservation, creditsSpent: 0 }, { status: 201 }) : undefined });
    page(); await user.click(await screen.findByRole("button", { name: "Seleccionar bloque 11" }));
    await screen.findByText(/Saldo disponible:/u);
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar reserva" }).disabled).toBe(disabled));
    if (disabled) { expect(screen.queryByRole("button", { name: "Comprobar mis reservas" })).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(0); }
    else { await user.click(screen.getByRole("button", { name: "Confirmar reserva" })); expect(await screen.findByRole("heading", { name: "Reserva confirmada" })).toBeVisible(); expect(posts(fetch)).toHaveLength(1); }
  });
  it("prevents confirmation when the selected slot becomes full", async () => {
    const fetch = http(); page(); await review();
    act(() => client.setQueriesData({ queryKey: [...parkingKey(actor.id), "availability"] }, { items: [{ ...block, availablePlaces: 0, acceptingReservations: false }] }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar reserva" })).toBeDisabled());
    expect(screen.queryByRole("button", { name: "Comprobar mis reservas" })).not.toBeInTheDocument();
    expect(posts(fetch)).toHaveLength(0);
  });
  it("prevents a duplicate found on a later page without presenting recovery controls", async () => {
    const fetch = http({ handle: path => {
      if (path === ownUrl + "1&pageSize=100") return Response.json({ items: [], pagination: { page: 1, pageSize: 100, hasNextPage: true } });
      if (path === ownUrl + "2&pageSize=100") return Response.json({ items: [reservation], pagination: { page: 2, pageSize: 100, hasNextPage: false } });
    } });
    page(); await user.click(await screen.findByRole("button", { name: "Seleccionar bloque 11" }));
    expect(await screen.findByText("Ya tienes una reserva confirmada para esta franja.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Confirmar reserva" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Comprobar mis reservas" })).not.toBeInTheDocument();
    expect(posts(fetch)).toHaveLength(0);
  });
  it("does not treat cancelled parking reservations or other activity types as duplicates", async () => {
    http({ handle: path => path === ownUrl + "1&pageSize=100" ? Response.json({ items: [
      { ...reservation, status: "cancelled", cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "user", canCancel: false },
      { ...reservation, id: "501", resourceType: "event", resourceTitle: "Evento" },
    ], pagination: { page: 1, pageSize: 100, hasNextPage: false } }) : undefined });
    page(); await review();
    expect(screen.queryByText("Ya tienes una reserva confirmada para esta franja.")).not.toBeInTheDocument();
  });
  it("selects an available slot with the keyboard and identifies its details", async () => {
    http(); page();
    const slot = await screen.findByRole("button", { name: "Seleccionar bloque 11" });
    expect(slot).toHaveAccessibleDescription(/01\/06\/2030.*10:00.*11:00.*4\/4 plazas disponibles.*Coste: 30 créditos/u);
    slot.focus(); await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Resumen de la reserva" })).toBeVisible();
    expect(slot).toHaveAttribute("aria-pressed", "true");
  });

  it("changes the reviewed slot and clears the review when date or availability changes", async () => {
    const fetch = http({ items: [block, { ...block, id: "12", startsAt: "2030-06-01T10:00:00.000Z", endsAt: "2030-06-01T11:00:00.000Z" }] });
    page(); await review();
    await user.click(screen.getByRole("button", { name: "Seleccionar bloque 12" }));
    expect(screen.getByRole("button", { name: "Seleccionar bloque 12" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/01\/06\/2030.*12:00 - 13:00/u, { selector: "span" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Actualizar disponibilidad" }));
    expect(screen.queryByRole("heading", { name: "Resumen de la reserva" })).not.toBeInTheDocument();
    await review();
    await user.clear(screen.getByLabelText("Fecha"));
    expect(screen.queryByRole("heading", { name: "Resumen de la reserva" })).not.toBeInTheDocument();
    expect(posts(fetch)).toHaveLength(0);
  });
  it.each([30, 0])("reviews and confirms one %i-credit place once, then refreshes availability and personal credits", async cost => {
    const pending = Promise.withResolvers(); let confirmed = false;
    const fetch = http({ items: [{ ...block, creditCost: cost }], handle: (path, options) => {
      if (path === postUrl && options?.method === "POST") return pending.promise;
      if (path === "/api/v1/credits/me") return Response.json({ balance: confirmed ? 100 - cost : 100 });
      if (confirmed && path.includes("parking-availability?")) return Response.json({ items: [{ ...block, creditCost: cost, availablePlaces: 3 }] });
    } });
    client.setQueryData(movementsKey(actor.id, 1), { items: [] });
    page(); await review();
    expect(screen.getByRole("heading", { name: "Resumen de la reserva" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Seleccionar bloque 11" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/01\/06\/2030.*10:00 - 11:00/u, { selector: "span" })).toBeVisible();
    expect(screen.getByText(`${cost} créditos`, { selector: "span" })).toBeVisible();
    expect(posts(fetch)).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Cancelar revisión" })).not.toBeInTheDocument();
    await screen.findByText("100 créditos");
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar reserva" })).toBeEnabled());
    await user.dblClick(screen.getByRole("button", { name: "Confirmar reserva" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    expect(screen.getByText("Confirmando una plaza…")).toBeVisible();
    expect(screen.queryByText(/Reserva confirmada ·/u)).not.toBeInTheDocument();
    expect(posts(fetch)[0][1]).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": token } });
    expect(posts(fetch)[0][1].body).toBeUndefined();
    confirmed = true;
    await act(async () => pending.resolve(Response.json({ ...reservation, creditsSpent: cost }, { status: 201, headers: { Location: "/api/v1/me/reservations/500" } })));
    expect(await screen.findByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
    await screen.findByText(`${100 - cost} créditos`);
    expect(await screen.findByText("3/4 plazas disponibles")).toBeVisible();
    expect(screen.getByText("Nº: 500")).toBeVisible();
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
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
    expect(await screen.findByText(/bloque completo o no disponible, reserva duplicada o saldo insuficiente/u)).toBeVisible();
    expect(screen.queryByText("private database trace")).not.toBeInTheDocument();
    expect(screen.queryByText(/Reserva confirmada ·/u)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar revisión y actualizar" }));
    expect(await screen.findByRole("button", { name: "Seleccionar bloque 11" })).toBeEnabled(); expect(posts(fetch)).toHaveLength(1);
  });

  it.each([401, 403])("handles confirmation %i through the existing session boundary and clears private state", async status => {
    const fetch = http({ handle: path => path === postUrl ? problem(status) : undefined });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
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
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
    expect(await screen.findByText(/El resultado es incierto/u)).toBeVisible();
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2030-06-02" } });
    expect(screen.getByText(/El resultado es incierto/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar reserva" })).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([path]) => path.startsWith(ownUrl) && path.endsWith("pageSize=20"))).toBe(false);
    await user.click(screen.getByRole("button", { name: "Comprobar mis reservas" }));
    expect(await screen.findByText(/La ausencia de coincidencias/u)).toBeVisible();
    expect(screen.queryByText(/Reserva 500:/u)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(await screen.findByText("Reserva 500: Confirmada. Consumo histórico: 30 créditos.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Mostrar reserva localizada 500" }));
    expect(await screen.findByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
    expect(posts(fetch)).toHaveLength(1);
    expect(fetch.mock.calls.filter(([path]) => path.startsWith(ownUrl) && path.endsWith("pageSize=20")).map(([path]) => path)).toEqual([ownUrl + "1&pageSize=20", ownUrl + "2&pageSize=20"]);
  });

  it("ignores events and rides with the same resource identifier in mixed own reservations", async () => {
    const fetch = http({ handle: path => {
      if (path === postUrl) return problem(500);
      if (path.startsWith(ownUrl) && path.endsWith("pageSize=20")) return Response.json({ items: [{ ...reservation, id: "501", resourceType: "event", resourceTitle: "Evento" }, { ...reservation, id: "502", resourceType: "ride", resourceTitle: "Salida" }, reservation],
        pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    } });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
    await user.click(await screen.findByRole("button", { name: "Comprobar mis reservas" }));
    expect(await screen.findByText("Reserva 500: Confirmada. Consumo histórico: 30 créditos.")).toBeVisible();
    expect(screen.queryByText(/Reserva 501:/u)).not.toBeInTheDocument(); expect(screen.queryByText(/Reserva 502:/u)).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });

  it("keeps uncertainty after a failed own query and retries only the read, including cancelled history", async () => {
    let reads = 0;
    const fetch = http({ handle: path => {
      if (path === postUrl) return problem(500);
      if (path.startsWith(ownUrl) && path.endsWith("pageSize=20")) return ++reads === 1 ? problem(500) : Response.json({ items: [{ ...reservation, status: "cancelled",
        cancelledAt: "2026-11-11T12:00:00Z", cancellationOrigin: "resource_cancellation", canCancel: false }],
      pagination: { page: 1, pageSize: 20, hasNextPage: false } });
    } });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
    await user.click(await screen.findByRole("button", { name: "Comprobar mis reservas" }));
    expect(await screen.findByText("No se ha podido comprobar el estado persistido.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reintentar consulta" }));
    expect(await screen.findByText("Reserva 500: Cancelada. Consumo histórico: 30 créditos.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Mostrar reserva localizada/u })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar reserva" })).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });

  it("retains an interrupted submitted intention across SPA navigation and clears it on session replacement", async () => {
    const fetch = http({ handle: (path, options) => path === postUrl ? new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }) : undefined });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    await user.click(screen.getByRole("link", { name: "Salir de prueba" }));
    await user.click(screen.getByRole("link", { name: "Volver de prueba" }));
    expect(await screen.findByRole("button", { name: "Comprobar mis reservas" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("resultado sigue siendo incierto");
    expect(screen.queryByRole("button", { name: "Confirmar reserva" })).not.toBeInTheDocument();
    await act(async () => { await replaceSession(client, anonymousSession, { expected: client.getQueryData(sessionKey) }); });
    await screen.findByRole("heading", { name: "Iniciar sesión", exact: true });
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(screen.queryByText(/CafeRacer Centro · Bloque 11/u)).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });
});
