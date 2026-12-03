import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { adminCreditsKey } from "../../credits.js";

const actor = { id: "8", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const authenticated = { authenticated: true, user: actor }, token = "a".repeat(43);
const target = { id: "25", name: "Eva", lastName: "García", email: "eva@example.test", phone: "+34 000", active: false, administrativeRole: null, managedEstablishmentId: null };
const establishment = { id: "9007199254740993", tradeName: "CafeRacer inactivo", address: "Dirección de prueba", active: false };
const targetKey = { kind: "user", id: target.id };
const personalApi = `/api/v1/admin/users/${target.id}/credits`, promotionalApi = `/api/v1/establishments/${establishment.id}/credits`;
const userList = (page = 1, items = [target], hasNextPage = false) => ({ items, pagination: { page, pageSize: 20, hasNextPage } });
const history = (items = [], page = 1, hasNextPage = false) => ({ items, pagination: { page, pageSize: 20, hasNextPage } });
const movement = (body, increase = true) => ({ id: "9007199254740995", occurredAt: "2030-03-02T10:00:00Z", operationType: increase ? "admin_increase" : "admin_decrease",
  direction: increase ? "credit" : "debit", amount: body.amount, balanceAfter: increase ? 125 : 75, concept: increase ? "Incremento administrativo" : "Reducción administrativa",
  origin: "human", reasonType: body.reasonType, comment: body.comment, details: null });
const problem = status => Response.json({ status, detail: "SELECT private-marker" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); window.history.replaceState(null, "", "/admin/creditos"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
function http(handler, session = () => Response.json(authenticated)) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return session();
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    if (handler) { const response = await handler(path, options); if (response) return response; }
    if (path.startsWith("/api/v1/admin/users?")) return Response.json(userList());
    if (path === "/api/v1/admin/establishments") return Response.json({ items: [establishment] });
    if ([personalApi, promotionalApi].includes(path)) return Response.json({ balance: 100 });
    if (path.startsWith(personalApi + "/movements") || path.startsWith(promotionalApi + "/movements")) return Response.json(history());
    return problem(500);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}
const posts = fetch => fetch.mock.calls.filter(([, options]) => options?.method === "POST");
async function select(kind = "user") {
  if (kind === "establishment") await user.click(await screen.findByRole("button", { name: "Establecimientos", exact: true }));
  await user.click(await screen.findByRole("button", { name: kind === "user" ? "Seleccionar Eva García" : "Seleccionar CafeRacer inactivo" }));
  await waitFor(() => expect(screen.getByRole("region", { name: /Eva García|CafeRacer inactivo/u })).toHaveTextContent("100 créditos"));
  await user.click(screen.getByRole("button", { name: "Ajuste administrativo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Revisar ajuste" })).toBeEnabled());
}
async function review(increase = true) {
  if (!increase) await user.click(screen.getByRole("button", { name: "Reducir créditos" }));
  await user.type(screen.getByLabelText("Cantidad de créditos"), "25");
  await user.selectOptions(screen.getByLabelText("Motivo del ajuste"), "correction");
  await user.type(screen.getByLabelText("Comentario justificativo"), "Rectificación controlada.");
  await user.click(screen.getByRole("button", { name: "Revisar ajuste" }));
  await screen.findByRole("button", { name: "Confirmar ajuste" });
}

describe("IF-29 administrative adjustments with controlled HTTP", () => {
  it("verifies entry before listing users, includes inactive accounts and exposes administrative navigation", async () => {
    let resolve;
    client.setQueryData(sessionKey, authenticated);
    const fetch = http(undefined, () => new Promise(done => { resolve = done; }));
    page(); await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(screen.queryByText(target.email)).not.toBeInTheDocument();
    await act(async () => resolve(Response.json(authenticated)));
    expect(await screen.findByRole("button", { name: "Seleccionar Eva García" })).toBeVisible();
    expect(screen.getByText("Inactivo · ID 25")).toBeVisible();
    expect(within(screen.getByRole("navigation", { name: "Navegación de administración general" })).getByRole("link", { name: "Créditos" })).toHaveAttribute("href", "/admin/creditos");
  });

  it.each([null, "establishment_manager"])("denies non-administrative role %s before private queries", async administrativeRole => {
    const fetch = http(undefined, () => Response.json({ authenticated: true, user: { ...actor, administrativeRole } }));
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Usuarios", exact: true })).not.toBeInTheDocument();
  });

  it("preserves the exact administrative destination when authentication is missing", async () => {
    http(undefined, () => Response.json(anonymousSession)); page();
    await screen.findByRole("heading", { name: "Iniciar sesión" });
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/admin/creditos");
  });

  it("paginates users and uses the complete administrative establishment collection without public-list substitution", async () => {
    const fetch = http(path => {
      if (path.startsWith("/api/v1/admin/users?")) {
        const next = path.includes("page=2&"); return Response.json(userList(next ? 2 : 1, next ? [] : [target], !next));
      }
    });
    page(); await screen.findByRole("button", { name: "Seleccionar Eva García" });
    await user.click(within(screen.getByRole("navigation", { name: "Paginación de destinatarios" })).getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("No hay destinatarios en esta página.")).toBeVisible();
    await select("establishment");
    expect(screen.getByText(/Titular inactivo/u)).toBeVisible();
    expect(fetch.mock.calls.some(([path]) => path === "/api/v1/admin/establishments")).toBe(true);
    expect(fetch.mock.calls.some(([path]) => path === "/api/v1/establishments")).toBe(false);
    expect(fetch.mock.calls.some(([path]) => path === promotionalApi)).toBe(true);
  });

  it.each([["user", true], ["user", false], ["establishment", true], ["establishment", false]])("confirms a %s account adjustment, increase=%s, with the exact body and CSRF", async (kind, increase) => {
    let changed = false, confirmed;
    const endpoint = `/api/v1/admin/${kind === "user" ? "users/25" : "establishments/" + establishment.id}/credits/${increase ? "increases" : "decreases"}`;
    const api = kind === "user" ? personalApi : promotionalApi;
    const fetch = http((path, options) => {
      if (path === endpoint) { changed = true; confirmed = movement(JSON.parse(options.body), increase); return Response.json(confirmed, { status: 201 }); }
      if (changed && path === api) return Response.json({ balance: confirmed.balanceAfter });
      if (changed && path.startsWith(api + "/movements")) return Response.json(history([confirmed]));
    });
    client.setQueryData(["private", "unrelated", actor.id], { marker: true });
    page(); await select(kind); await review(increase);
    const confirmation = within(screen.getByRole("dialog", { name: "Revisión del ajuste" }));
    expect(confirmation.getByText(/^(Incremento|Reducción) para/u)).toHaveTextContent(`${increase ? "Incremento" : "Reducción"} para ${kind === "user" ? "Eva García" : establishment.tradeName}`);
    expect(confirmation.getByText("Motivo: Corrección")).toBeVisible();
    expect(confirmation.getByText("Comentario: Rectificación controlada.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));
    expect(await screen.findByRole("heading", { name: "Ajuste confirmado" })).toBeVisible();
    expect(posts(fetch)).toHaveLength(1); expect(posts(fetch)[0][0]).toBe(endpoint);
    expect(JSON.parse(posts(fetch)[0][1].body)).toEqual({ amount: 25, reasonType: "correction", comment: "Rectificación controlada." });
    expect(posts(fetch)[0][1]).toMatchObject({ credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": token } });
    expect(await screen.findByRole("list", { name: "Movimientos de la cuenta" })).toHaveTextContent(confirmed.concept);
    expect(screen.getByRole("region", { name: kind === "user" ? "Eva García" : establishment.tradeName })).toHaveTextContent(`${confirmed.balanceAfter} créditos`);
    expect(client.getQueryState(["private", "unrelated", actor.id]).isInvalidated).toBe(false);
  });

  it("validates quantity, reason and comment, and cancels an explicit review without any POST", async () => {
    const fetch = http(); page(); await select();
    for (const amount of ["0", "-1", "1.5", "25"]) {
      fireEvent.change(screen.getByLabelText("Cantidad de créditos"), { target: { value: amount } });
      await user.click(screen.getByRole("button", { name: "Revisar ajuste" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("selecciona un motivo");
    }
    await user.selectOptions(screen.getByLabelText("Motivo del ajuste"), "other");
    await user.type(screen.getByLabelText("Comentario justificativo"), "Comentario");
    await user.click(screen.getByRole("button", { name: "Revisar ajuste" }));
    expect(await screen.findByRole("button", { name: "Confirmar ajuste" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Establecimientos", exact: true })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Cancelar revisión" }));
    expect(screen.getByLabelText("Cantidad de créditos")).toHaveValue("25"); expect(posts(fetch)).toHaveLength(0);
  });

  it("blocks duplicate confirmations until the server responds", async () => {
    let resolve, body;
    const fetch = http((path, options) => options.method === "POST" ? new Promise(done => { body = JSON.parse(options.body); resolve = done; }) : undefined);
    page(); await select(); await review();
    const button = screen.getByRole("button", { name: "Confirmar ajuste" }); fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    expect(screen.queryByText("Ajuste confirmado")).not.toBeInTheDocument();
    await act(async () => resolve(Response.json(movement(body), { status: 201 })));
    await screen.findByRole("heading", { name: "Ajuste confirmado" });
  });

  it("retries list and financial errors without inventing a zero balance", async () => {
    let listed = false, loaded = false;
    http(path => path.startsWith("/api/v1/admin/users?") ? listed ? Response.json(userList()) : problem(500)
      : path === personalApi || path.startsWith(personalApi + "/movements") ? loaded ? Response.json(path === personalApi ? { balance: 0 } : history()) : problem(500) : undefined);
    page(); await screen.findByRole("button", { name: "Reintentar destinatarios" });
    listed = true; await user.click(screen.getByRole("button", { name: "Reintentar destinatarios" }));
    await user.click(await screen.findByRole("button", { name: "Seleccionar Eva García" }));
    await screen.findByRole("button", { name: "Reintentar historial" }); expect(screen.queryByText("0 créditos")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ajuste administrativo" }));
    expect(screen.getByRole("button", { name: "Revisar ajuste" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Cerrar ventana" })); loaded = true;
    await user.click(screen.getByRole("button", { name: "Actualizar saldo e historial" }));
    await waitFor(() => expect(screen.getByRole("region", { name: "Eva García" })).toHaveTextContent("0 créditos"));
    expect(await screen.findByText("No hay movimientos en esta página.")).toBeVisible();
  });

  it("paginates the selected account history independently of the recipient list", async () => {
    const item = movement({ amount: 25, reasonType: "correction", comment: "Histórico" });
    const fetch = http(path => {
      if (!path.startsWith(personalApi + "/movements")) return;
      const next = new URL(path, "https://example.test").searchParams.get("page") === "2";
      return Response.json(history(next ? [] : [item], next ? 2 : 1, !next));
    });
    page(); await select();
    await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
    const pagination = within(screen.getByRole("navigation", { name: "Paginación de movimientos de la cuenta" }));
    await user.click(pagination.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("No hay movimientos en esta página.")).toBeVisible();
    expect(pagination.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    expect(fetch.mock.calls.some(([path]) => path === personalApi + "/movements?page=2&pageSize=20")).toBe(true);
    await user.click(pagination.getByRole("button", { name: "Anterior" }));
    expect(await screen.findByRole("list", { name: "Movimientos de la cuenta" })).toHaveTextContent(item.concept);
  });

  it.each([409, 422])("shows a definitive %i rejection without automatically resubmitting", async status => {
    const fetch = http((path, options) => options.method === "POST" ? problem(status) : undefined);
    page(); await select(); await review(false); await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(status === 409 ? "saldo disponible" : "servidor ha rechazado");
    expect(posts(fetch)).toHaveLength(1); expect(screen.queryByText("Ajuste confirmado")).not.toBeInTheDocument();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it.each(["network", "invalid response"])("keeps an adjustment uncertain after %s, even when refreshed history appears to match", async failure => {
    let submitted;
    const fetch = http((path, options) => {
      if (options.method === "POST") {
        submitted = JSON.parse(options.body);
        if (failure === "network") throw new Error("private-marker");
        return Response.json({ ...movement(submitted), amount: "private-marker" }, { status: 201 });
      }
      if (submitted && path.startsWith(personalApi + "/movements")) return Response.json(history([movement(submitted)]));
    });
    page(); await select(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));
    await screen.findByRole("button", { name: "Consultar estado del ajuste" });
    await user.click(screen.getByRole("button", { name: "Consultar estado del ajuste" }));
    expect(await screen.findByText(/Estos datos no confirman por sí solos/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar ajuste" })).not.toBeInTheDocument();
    expect(screen.queryByText("Ajuste confirmado")).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    // Leaving and selecting the same account cannot silently turn this into a new attempt.
    await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));
    await user.click(screen.getByRole("button", { name: "Establecimientos", exact: true }));
    await user.click(screen.getByRole("button", { name: "Usuarios", exact: true }));
    await user.click(await screen.findByRole("button", { name: "Seleccionar Eva García" }));
    await screen.findByRole("button", { name: "Consultar estado del ajuste" });
    expect(screen.queryByRole("button", { name: "Revisar ajuste" })).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(1);
  });

  it.each([401, 403])("hides private information and clears caches when the adjustment returns %i", async status => {
    const fetch = http((path, options) => options.method === "POST" ? problem(status) : undefined);
    page(); await select(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));
    if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: adminCreditsKey(actor.id, targetKey) })).toHaveLength(0));
    expect(client.getMutationCache().getAll()).toHaveLength(0); expect(posts(fetch)).toHaveLength(1);
  });

  it("ignores a late adjustment response after logout", async () => {
    let resolve, body;
    const fetch = http((path, options) => options.method === "POST" ? new Promise(done => { body = JSON.parse(options.body); resolve = done; }) : undefined);
    page(); await select(); await review(); await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await screen.findByRole("heading", { name: "Iniciar sesión" });
    await act(async () => resolve(Response.json(movement(body), { status: 201 })));
    expect(screen.queryByText("Ajuste confirmado")).not.toBeInTheDocument(); expect(client.getMutationCache().getAll()).toHaveLength(0);
  });
});
