import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { promotionalCreditsKey } from "../../credits.js";

const actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const authenticated = { authenticated: true, user: actor }, recipient = { id: "25", name: "Eva", lastName: "García" };
const route = "/gestion/establecimientos/7/creditos", api = "/api/v1/establishments/7/credits", token = "a".repeat(43);
const movement = { id: "9007199254740993", occurredAt: "2030-03-02T08:00:00Z", operationType: "admin_increase", direction: "credit",
  amount: 1000, balanceAfter: 1000, concept: "Dotación promocional", origin: "human", reasonType: "promotion", comment: "Dotación", details: null };
const history = (items = [movement], page = 1, hasNextPage = false) => ({ items, pagination: { page, pageSize: 20, hasNextPage } });
const reply = body => ({ transferOperationId: body.transferOperationId, recipientId: body.recipientId, amount: body.amount,
  occurredAt: "2030-03-02T10:00:00Z", balanceAfter: 850 });
const problem = status => Response.json({ status, detail: "SELECT private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); window.history.replaceState(null, "", route); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
function http(handler, session = () => Response.json(authenticated)) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return session();
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (handler) { const response = await handler(path, options); if (response) return response; }
    if (path === api) return Response.json({ balance: 1000 });
    if (path.startsWith(api + "/movements")) return Response.json(history());
    if (path.startsWith(api + "/recipients")) return Response.json(recipient);
    if (path === "/api/v1/establishments") return Response.json({ items: [] });
    return problem(500);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}
const posts = fetch => fetch.mock.calls.filter(([path, options]) => path === api + "/transfers" && options?.method === "POST");
async function openTransfer() {
  await user.click(await screen.findByRole("button", { name: "Transferir créditos" }));
}
async function identify() {
  await openTransfer();
  await user.type(await screen.findByLabelText("Correo electrónico exacto del beneficiario"), "eva@example.test");
  await user.click(screen.getByRole("button", { name: "Identificar" }));
  await screen.findByText(/Beneficiario identificado: Eva García/u);
}
async function review() {
  await identify();
  await user.type(screen.getByLabelText("Cantidad de créditos"), "150");
  await user.type(screen.getByLabelText("Concepto de la recompensa"), "Recompensa de participación");
  await user.click(screen.getByRole("button", { name: "Transferir" }));
  await screen.findByRole("button", { name: "Confirmar" });
}

describe("IF-25 promotional credits with controlled HTTP", () => {
  it("opens and closes the transfer modal without sending an operation", async () => {
    const fetch = http(); page();
    const trigger = await screen.findByRole("button", { name: "Transferir créditos" });
    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Transferir créditos" });
    expect(within(dialog).getByLabelText("Correo electrónico exacto del beneficiario")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cerrar ventana" }));
    expect(trigger).toHaveFocus();
    expect(posts(fetch)).toHaveLength(0);
  });

  it("distinguishes credits and debits in the promotional history", async () => {
    http(path => path.startsWith(api + "/movements") ? Response.json(history([movement,
      { ...movement, id: "2", concept: "Recompensa", direction: "debit", operationType: "promotional_transfer", amount: 150 }])) : undefined);
    page();
    expect(await screen.findByText("+1000 créditos")).toBeVisible();
    expect(screen.getByText("−150 créditos")).toBeVisible();
    expect(screen.getAllByText("02/03/2030 09:00")).toHaveLength(2);
  });

  it("checks the current session before showing cached data, then reads balance, paginated movements and the contextual link", async () => {
    let resolve;
    client.setQueryData(sessionKey, authenticated);
    client.setQueryData([...promotionalCreditsKey(actor.id, "7"), "balance"], { balance: 999 });
    const fetch = http(path => {
      if (path.startsWith(api + "/movements")) {
        const next = new URL(path, "https://example.test").searchParams.get("page") === "2";
        return Response.json(history(next ? [] : [movement], next ? 2 : 1, !next));
      }
    }, () => new Promise(done => { resolve = done; }));
    page(); await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(screen.queryByText("999 créditos")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Gestión del establecimiento" })).not.toBeInTheDocument();
    await act(async () => resolve(Response.json(authenticated)));
    expect(await screen.findByText("Dotación promocional")).toBeVisible();
    const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
    expect(nav.getAllByRole("link")).toHaveLength(8);
    expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", route);
    expect(screen.getByRole("region", { name: "Saldo promocional disponible" })).toHaveTextContent("1000 créditos");
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("No hay movimientos en esta página.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(await screen.findByText("Dotación promocional")).toBeVisible();
  });

  it.each([{ administrativeRole: null, managedEstablishmentId: null },
    { managedEstablishmentId: "2" }, { managedEstablishmentId: null }])("does not request promotional data for an unauthorized session %j", async change => {
    const fetch = http(undefined, () => Response.json({ authenticated: true, user: { ...actor, ...change } }));
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(screen.queryByRole("navigation", { name: "Gestión del establecimiento" })).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledOnce(); expect(screen.queryByLabelText("Cantidad de créditos")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Créditos promocionales" })).not.toBeInTheDocument();
  });

  it("permits the general administrator's documented read access without recipient lookup or transfer controls", async () => {
    const fetch = http(undefined, () => Response.json({ authenticated: true, user: { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null } }));
    page(); expect(await screen.findByText("Dotación promocional")).toBeVisible();
    const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
    expect(nav.getAllByRole("link")).toHaveLength(8);
    expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", route);
    expect(screen.getByText(/Consulta administrativa/u)).toBeVisible();
    expect(screen.queryByLabelText("Correo electrónico exacto del beneficiario")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Cantidad de créditos")).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([path]) => path.includes("/recipients") || path.includes("/transfers"))).toBe(false);
  });

  it("returns an anonymous visitor to login with the exact requested destination", async () => {
    const fetch = http(undefined, () => Response.json(anonymousSession));
    page(); await screen.findByRole("heading", { name: "Iniciar sesión" });
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe(route);
    expect(fetch.mock.calls.every(([path]) => !path.startsWith(api))).toBe(true);
  });

  it("enters from the manager's account menu and establishment navigation", async () => {
    window.history.replaceState(null, "", "/establecimientos");
    http(path => path === "/api/v1/establishments/7/dashboard" ? Response.json({ establishmentId: "7",
      indicators: { upcomingEvents: 0, upcomingRides: 0, futureConfirmedReservations: 0, upcomingParkingBlocks: 0, promotionalBalance: 1000 },
      upcomingActivities: [], upcomingParkingBlocks: [] }) : undefined);
    page();
    await user.click(await screen.findByRole("button", { name: "Opciones de cuenta de Gestor" }));
    await user.click(screen.getByRole("link", { name: "Gestionar establecimiento" }));
    const nav = await screen.findByRole("navigation", { name: "Gestión del establecimiento" }, { timeout: 5000 });
    await user.click(within(nav).getByRole("link", { name: "Créditos promocionales" }));
    expect(await screen.findByText("Dotación promocional")).toBeVisible(); expect(window.location.pathname).toBe(route);
  });

  it("retries an unknown entry session explicitly and clears cached information from the previous actor", async () => {
    let attempts = 0;
    client.setQueryData(sessionKey, { authenticated: true, user: { ...actor, id: "9" } });
    client.setQueryData([...promotionalCreditsKey("9", "7"), "balance"], { balance: 999 });
    const fetch = http(undefined, () => ++attempts === 1 ? problem(503) : Response.json(authenticated));
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el acceso");
    expect(fetch).toHaveBeenCalledOnce(); expect(screen.queryByText("999 créditos")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Comprobar sesión" }));
    expect(await screen.findByText("Dotación promocional")).toBeVisible();
    expect(client.getQueryCache().findAll({ queryKey: promotionalCreditsKey("9", "7") })).toHaveLength(0);
  });

  it("distinguishes load errors from a confirmed zero balance and empty history, with manual retry", async () => {
    let success = false;
    http(path => path === api || path.startsWith(api + "/movements")
      ? success ? Response.json(path === api ? { balance: 0 } : history([])) : problem(500) : undefined);
    page(); await screen.findByRole("button", { name: "Reintentar historial" });
    expect(screen.queryByText("0 créditos")).not.toBeInTheDocument(); expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    success = true; await user.click(screen.getByRole("button", { name: "Reintentar saldo" }));
    await user.click(screen.getByRole("button", { name: "Reintentar historial" }));
    await waitFor(() => expect(screen.getByRole("region", { name: "Saldo promocional disponible" })).toHaveTextContent("0 créditos"));
    expect(await screen.findByText("No hay movimientos en esta página.")).toBeVisible();
  });

  it.each([404, 429, 500])("handles recipient lookup %i without displaying unauthorized details or enabling a transfer", async status => {
    const fetch = http(path => path.startsWith(api + "/recipients") ? problem(status) : undefined);
    page(); await openTransfer(); await user.type(await screen.findByLabelText("Correo electrónico exacto del beneficiario"), "eva@example.test");
    await user.click(screen.getByRole("button", { name: "Identificar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(status === 429 ? "límite de consultas" : status === 404 ? "correo exacto" : "solicitar la consulta de nuevo");
    expect(screen.getByRole("button", { name: "Transferir" })).toBeDisabled(); expect(posts(fetch)).toHaveLength(0);
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    const queries = fetch.mock.calls.filter(([path]) => path.startsWith(api + "/recipients"));
    expect(queries).toHaveLength(1); expect(new URL(queries[0][0], "https://example.test").searchParams.get("email")).toBe("eva@example.test");
  });

  it("removes an identified beneficiary when the email changes and ignores late lookup responses", async () => {
    let resolve;
    http(path => path.startsWith(api + "/recipients") ? new Promise(done => { resolve = done; }) : undefined);
    page(); await openTransfer(); const input = await screen.findByLabelText("Correo electrónico exacto del beneficiario");
    await user.type(input, "eva@example.test"); await user.click(screen.getByRole("button", { name: "Identificar" }));
    expect(await screen.findByText("Identificando al beneficiario…")).toBeVisible();
    await user.clear(input); await user.type(input, "other@example.test");
    await act(async () => resolve(Response.json(recipient)));
    expect(screen.queryByText(/Beneficiario identificado/u)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Transferir" })).toBeDisabled();
  });

  it("rejects recipient responses containing fields outside the authorized representation", async () => {
    http(path => path.startsWith(api + "/recipients") ? Response.json({ ...recipient, email: "private-marker", balance: 500 }) : undefined);
    page(); await openTransfer(); await user.type(await screen.findByLabelText("Correo electrónico exacto del beneficiario"), "eva@example.test");
    await user.click(screen.getByRole("button", { name: "Identificar" }));
    await screen.findByRole("alert");
    expect(screen.queryByText(/Beneficiario identificado/u)).not.toBeInTheDocument();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Transferir" })).toBeDisabled();
  });

  it("requires review, permits cancellation without writing and validates positive integer amounts and concept", async () => {
    const fetch = http(); page(); await identify();
    await user.type(screen.getByLabelText("Cantidad de créditos"), "1.5");
    await user.click(screen.getByRole("button", { name: "Transferir" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("cantidad entera positiva");
    await user.clear(screen.getByLabelText("Cantidad de créditos")); await user.type(screen.getByLabelText("Cantidad de créditos"), "150");
    await user.type(screen.getByLabelText("Concepto de la recompensa"), "Recompensa");
    await user.click(screen.getByRole("button", { name: "Transferir" }));
    const confirmation = screen.getByRole("dialog", { name: "Confirmar transferencia" });
    expect(confirmation).toHaveTextContent("Eva García");
    expect(confirmation).toHaveTextContent("1000 créditos");
    expect(confirmation).toHaveTextContent("850 créditos");
    expect(confirmation).toHaveTextContent("Recompensa");
    expect(await screen.findByRole("button", { name: "Confirmar" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(screen.getByLabelText("Cantidad de créditos")).toHaveValue("150"); expect(posts(fetch)).toHaveLength(0);
  });

  it("sends only the strict transfer body with CSRF, blocks duplicates and refreshes only affected financial queries", async () => {
    let resolve, done = false, submitted;
    const fetch = http((path, options) => {
      if (path === api + "/transfers") { submitted = JSON.parse(options.body); return new Promise(next => { resolve = next; }); }
      if (done && path === api) return Response.json({ balance: 850 });
      if (done && path.startsWith(api + "/movements")) return Response.json(history([{ ...movement, id: "90", operationType: "promotional_transfer", direction: "debit", amount: 150, balanceAfter: 850, concept: "Recompensa confirmada" }]));
    });
    client.setQueryData(["establishments", "list"], { items: [] });
    client.setQueryData(["private", "unrelated", actor.id], { retained: true });
    page(); await review();
    const button = screen.getByRole("button", { name: "Confirmar" }); fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    expect(Object.keys(submitted).sort()).toEqual(["amount", "concept", "recipientId", "transferOperationId"]);
    expect(submitted).toMatchObject({ amount: 150, concept: "Recompensa de participación", recipientId: "25", transferOperationId: expect.stringMatching(/^[0-9a-f-]{14}4[0-9a-f-]{21}$/u) });
    expect(posts(fetch)[0][1]).toMatchObject({ credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": token, "Content-Type": "application/json" } });
    expect(screen.queryByText("Transferencia confirmada")).not.toBeInTheDocument();
    done = true; await act(async () => resolve(Response.json(reply(submitted), { status: 201 })));
    expect(await screen.findByText("Transferencia confirmada.")).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Transferir créditos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Confirmar transferencia" })).not.toBeInTheDocument();
    expect(await screen.findByText("Recompensa confirmada")).toBeVisible();
    expect(screen.getByRole("region", { name: "Saldo promocional disponible" })).toHaveTextContent("850 créditos");
    expect(client.getQueryState(["private", "unrelated", actor.id]).isInvalidated).toBe(false);
    expect(client.getQueryData(["establishments", "list"])).toEqual({ items: [] });
  });

  it.each(["network", "invalid response"])("keeps the exact intention after %s and recovers explicitly with the same UUID", async failure => {
    let attempts = 0;
    const uuid = vi.spyOn(crypto, "randomUUID");
    const fetch = http((path, options) => {
      if (path !== api + "/transfers") return;
      attempts++;
      if (attempts === 1) {
        if (failure === "network") throw new Error("private-marker");
        return Response.json({ ...reply(JSON.parse(options.body)), balanceAfter: "private-marker" }, { status: 201 });
      }
      return Response.json(reply(JSON.parse(options.body)), { status: 200 });
    });
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar" }));
    await screen.findByRole("button", { name: "Recuperar esta transferencia" });
    expect(screen.queryByText("Transferencia confirmada")).not.toBeInTheDocument(); expect(screen.getByRole("dialog", { name: "Confirmar transferencia" })).toBeVisible();
    expect(posts(fetch)).toHaveLength(1); expect(fetch.mock.calls.filter(([path]) => path === api)).toHaveLength(1);
    if (failure === "network") {
      await act(async () => { window.history.pushState(null, "", "/cuenta"); fireEvent.popState(window); });
      await screen.findByRole("heading", { name: "Resumen", level: 1 });
      await act(async () => { window.history.back(); });
      await screen.findByRole("button", { name: "Recuperar esta transferencia" });
      expect(screen.getByRole("dialog", { name: "Confirmar transferencia" })).toBeVisible();
    }
    await user.click(screen.getByRole("button", { name: "Recuperar esta transferencia" }));
    expect(await screen.findByText("Transferencia confirmada.")).toBeVisible();
    expect(posts(fetch)).toHaveLength(2); expect(posts(fetch)[1][1].body).toBe(posts(fetch)[0][1].body); expect(uuid).toHaveBeenCalledOnce();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it("reports a confirmed conflict without automatically resubmitting or claiming success", async () => {
    const fetch = http(path => path === api + "/transfers" ? problem(409) : undefined);
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("saldo es insuficiente o existe un conflicto");
    expect(posts(fetch)).toHaveLength(1); expect(screen.queryByText("Transferencia confirmada")).not.toBeInTheDocument();
  });

  it.each([401, 403])("clears private cache and hides the panel on an authoritative query %i", async status => {
    http(path => path === api ? problem(status) : undefined);
    client.setQueryData(["private", "old"], { marker: "private-marker" });
    page();
    if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    await waitFor(() => expect(client.getQueryData(["private", "old"])).toBeUndefined());
    expect(screen.queryByLabelText("Cantidad de créditos")).not.toBeInTheDocument();
  });

  it("does not restore private information or a transfer result after logout while the POST is pending", async () => {
    let resolve, submitted;
    const fetch = http((path, options) => path === api + "/transfers" ? new Promise(done => { submitted = JSON.parse(options.body); resolve = done; }) : undefined);
    page(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await screen.findByRole("heading", { name: "Iniciar sesión" });
    await act(async () => resolve(Response.json(reply(submitted), { status: 201 })));
    expect(screen.queryByText("Transferencia confirmada")).not.toBeInTheDocument();
    expect(client.getQueryCache().findAll({ queryKey: promotionalCreditsKey(actor.id, "7") })).toHaveLength(0);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
  });
});
