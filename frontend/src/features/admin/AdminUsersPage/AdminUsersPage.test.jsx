import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { detailKey, listKey, listOptions, validateAdministration } from "./users.js";

const actor = { id: "25", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const authenticated = { authenticated: true, user: actor }, csrf = "x".repeat(43);
const target = { id: "9223372036854775807", name: "Eva", lastName: "Ríos", email: "eva@example.test", phone: "+34 000",
  active: false, administrativeRole: "establishment_manager", managedEstablishmentId: "9007199254740993" };
const self = { ...target, ...actor, email: "ana@example.test", active: true };
const originalEstablishment = { id: target.managedEstablishmentId, tradeName: "CafeRacer Granada", address: "Granada", active: true };
const otherEstablishment = { id: "9223372036854775807", tradeName: "CafeRacer Sevilla", address: "Sevilla", active: false };
const problem = (status, errors) => Response.json({ status, detail: "private-marker", errors }, { status, headers: { "Content-Type": "application/problem+json" } });
const collection = (items, page = 1, hasNextPage = false) => Response.json({ items, pagination: { page, pageSize: 20, hasNextPage } });
let client, fetch, stored, sessionResponse, listResponse, detailResponse, establishmentsResponse, patchResponse, activationResponse, deactivationResponse, csrfResponse;
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
const selectTarget = async () => userEvent.setup().click(await screen.findByRole("button", { name: "Ver cuenta de Eva Ríos" }));
const detail = (name = "Eva Ríos") => within(screen.getByRole("dialog", { name, exact: true }));
const editor = () => within(screen.getByRole("dialog", { name: "Editar rol y asignación" }));
const editButton = () => detail().getByRole("button", { name: "Editar rol y asignación" });
const form = () => within(editor().getByRole("form", { name: "Administración de la cuenta" }));
const role = () => form().getByRole("combobox", { name: "Rol administrativo" });
const establishment = () => form().getByRole("combobox", { name: "Establecimiento asignado" });
const openEditor = async () => userEvent.setup().click(await detail().findByRole("button", { name: "Editar rol y asignación" }));
const review = async () => userEvent.setup().click(form().getByRole("button", { name: "Revisar cambios" }));
const confirm = async () => userEvent.setup().click(screen.getByRole("button", { name: "Confirmar cambios" }));
const listCalls = () => fetch.mock.calls.filter(([url]) => url.startsWith("/api/v1/admin/users?"));
const mutations = () => fetch.mock.calls.filter(([, options]) => options.method === "PATCH");
const activations = () => fetch.mock.calls.filter(([url]) => url.endsWith("/activate"));
const deactivations = () => fetch.mock.calls.filter(([url]) => url.endsWith("/deactivate"));
async function reviewActivation() {
  await selectTarget(); await userEvent.setup().click(await screen.findByRole("button", { name: "Activar cuenta", exact: true }));
}
async function editRole(value = "general_administrator") {
  await selectTarget(); await screen.findByRole("dialog", { name: "Eva Ríos" }); await openEditor();
  await userEvent.setup().selectOptions(role(), value); await review();
}

beforeEach(() => {
  client = new QueryClient(); stored = { ...target };
  sessionResponse = () => Response.json(authenticated);
  listResponse = page => collection(page === 1 ? [stored, self] : [], page);
  detailResponse = id => Response.json(id === actor.id ? self : stored);
  establishmentsResponse = () => Response.json({ items: [originalEstablishment, otherEstablishment] });
  patchResponse = options => { stored = { ...stored, ...JSON.parse(options.body) }; return Response.json(stored); };
  activationResponse = () => { stored = { ...stored, active: true }; return Response.json(stored); };
  deactivationResponse = () => { stored = { ...stored, active: false }; return Response.json(stored); };
  csrfResponse = () => Response.json({ csrfToken: csrf });
  fetch = vi.fn(async (url, options = {}) => {
    if (url === "/api/v1/auth/session") return sessionResponse();
    if (url === "/api/v1/auth/csrf") return csrfResponse();
    if (url === "/api/v1/auth/logout") return new Response(null, { status: 204 });
    if (url.endsWith("/activate")) return activationResponse();
    if (url.endsWith("/deactivate")) return deactivationResponse();
    if (options.method === "PATCH") return patchResponse(options);
    if (url === "/api/v1/admin/establishments") return establishmentsResponse();
    if (url.startsWith("/api/v1/admin/users?")) {
      const params = new URL(url, window.location.origin).searchParams;
      return listResponse(Number(params.get("page")), params, options);
    }
    if (url.startsWith("/api/v1/admin/users/")) return detailResponse(url.split("/").at(-1));
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", fetch); window.history.replaceState(null, "", "/admin/usuarios");
});
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });

describe("IF-27 / CU-24 user administration with controlled HTTP", () => {
  it("verifies even a cached administrator before private reads and exposes the authorized navigation link", async () => {
    client.setQueryData(sessionKey, authenticated); let resolve;
    sessionResponse = () => new Promise(done => { resolve = done; });
    page(); expect(screen.queryByText(target.email)).not.toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    await act(async () => resolve(Response.json(authenticated)));
    expect(await screen.findByText(target.email)).toBeVisible();
    const navigation = within(screen.getByRole("navigation", { name: "Navegación de administración general" }));
    expect(navigation.getByRole("link", { name: "Usuarios" })).toHaveAttribute("href", "/admin/usuarios");
    expect(screen.getByRole("heading", { name: "Usuarios", level: 1 })).toHaveFocus();
    expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/auth/session")).toHaveLength(1);
    expect(client.getQueryCache().find({ queryKey: listKey(actor.id, 1), exact: true }).meta.private).toBe(true);
  });

  it.each([null, "establishment_manager"])("denies an authenticated %s role without requesting user data", async administrativeRole => {
    sessionResponse = () => Response.json({ authenticated: true, user: { ...actor, administrativeRole } });
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(fetch).toHaveBeenCalledOnce(); expect(screen.queryByText(target.email)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Administración de usuarios" })).not.toBeInTheDocument();
  });

  it("redirects anonymous users to login and removes private caches", async () => {
    client.setQueryData(sessionKey, authenticated); client.setQueryData(listKey(actor.id, 1), { items: [target] });
    sessionResponse = () => Response.json(anonymousSession);
    page(); await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(window.location.pathname).toBe("/iniciar-sesion"); expect(client.getQueryData(listKey(actor.id, 1))).toBeUndefined();
    expect(screen.queryByText(target.email)).not.toBeInTheDocument();
  });

  it("lists states, selects a complete detail and paginates when filters are unset", async () => {
    listResponse = page => collection(page === 1 ? [stored] : [self], page, page === 1);
    page(); await selectTarget(); await screen.findByRole("dialog", { name: "Eva Ríos" });
    expect(await detail().findByText(originalEstablishment.tradeName)).toBeVisible();
    expect(detail().getByText(target.phone)).toBeVisible();
    expect(detail().getByText(`Identificador: ${target.id} ·`)).toBeVisible();
    expect(detail().getByText("Cuenta inactiva", { exact: true })).toBeVisible();
    await userEvent.setup().click(detail().getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.getByRole("button", { name: "Ver cuenta de Eva Ríos" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Siguiente" }));
    await screen.findByText("Página 2"); expect(screen.queryByText(target.phone)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Anterior" }));
    await screen.findByText("Página 1"); expect(mutations()).toHaveLength(0);
    expect(listCalls().map(([url]) => url)).toEqual([1, 2, 1].map(page => `/api/v1/admin/users?page=${page}&pageSize=20`));
  });

  it("combines server filters, resets pagination and shows the filtered empty state", async () => {
    listResponse = (page, params) => collection(params.has("search") ? [] : [stored], page, page === 1 && !params.has("search"));
    page(); await screen.findByText("Página 1");
    const actions = userEvent.setup();
    const next = () => screen.getByRole("button", { name: "Siguiente" });
    const roleFilter = screen.getByRole("combobox", { name: "Rol administrativo" });
    const statusFilter = screen.getByRole("combobox", { name: "Estado" });
    const search = screen.getByRole("searchbox", { name: "Buscar" });
    await actions.click(next()); await screen.findByText("Página 2");
    await actions.selectOptions(roleFilter, "none"); await screen.findByText("Página 1");
    await actions.click(next()); await screen.findByText("Página 2");
    await actions.selectOptions(statusFilter, "inactive"); await screen.findByText("Página 1");
    await actions.click(next()); await screen.findByText("Página 2");
    const count = listCalls().length;
    fireEvent.change(search, { target: { value: "E" } });
    fireEvent.change(search, { target: { value: "  Eva%_  " } });
    expect(listCalls()).toHaveLength(count);
    expect(screen.queryByText("Página 2")).not.toBeInTheDocument();
    await screen.findByText("No hay usuarios que coincidan con los filtros.");
    expect(await screen.findByText("Página 1")).toBeVisible();
    expect(listCalls().slice(count).map(([url]) => url)).toEqual([
      "/api/v1/admin/users?page=1&pageSize=20&search=Eva%25_&role=none&status=inactive",
    ]);
    expect(next()).toBeDisabled();
    expect(client.getQueryCache().find({ queryKey: listKey(actor.id, 1, { search: "Eva%_", role: "none", status: "inactive" }), exact: true })
      .meta.private).toBe(true);
    await actions.selectOptions(statusFilter, "active");
    await screen.findByText("No hay usuarios que coincidan con los filtros.");
    expect(listCalls().at(-1)[0]).toContain("role=none&status=active");
  });

  it("ignores an older response after changing filters even when the network returns it late", async () => {
    let finishOld;
    listResponse = (page, params) => params.get("role") === "none"
      ? new Promise(resolve => { finishOld = resolve; })
      : collection(params.has("role") ? [self] : [stored], page);
    page(); await screen.findByText(target.email);
    const filter = screen.getByRole("combobox", { name: "Rol administrativo" });
    const actions = userEvent.setup();
    await actions.selectOptions(filter, "none");
    await waitFor(() => expect(finishOld).toBeTypeOf("function"));
    const [, options] = listCalls().at(-1);
    await actions.selectOptions(filter, "general_administrator");
    expect(await screen.findByText(self.email)).toBeVisible();
    expect(options.signal.aborted).toBe(true);
    await act(async () => finishOld(collection([target])));
    expect(screen.queryByText(target.email)).not.toBeInTheDocument();
    expect(screen.getByText(self.email)).toBeVisible();
  });

  it.each(["role", "assignment", "activation"])("refreshes the active filter and invalidates other list variants after %s", async change => {
    const filters = change === "activation" ? { status: "inactive" } : { role: "establishment_manager" };
    const otherFilters = change === "activation" ? { status: "active" } : { role: "general_administrator" };
    const other = listOptions(actor.id, 2, otherFilters);
    const representation = { items: [], pagination: { page: 2, pageSize: 20, hasNextPage: false } };
    client.setQueryData(other.queryKey, representation);
    listResponse = (page, params) => collection(
      (!params.has("role") || params.get("role") === stored.administrativeRole) &&
      (!params.has("status") || params.get("status") === (stored.active ? "active" : "inactive")) ? [stored] : [], page,
    );
    page(); await screen.findByText(target.email);
    const actions = userEvent.setup();
    const [field, value] = Object.entries(filters)[0];
    await actions.selectOptions(screen.getByRole("combobox", { name: field === "status" ? "Estado" : "Rol administrativo" }), value);
    const queryKey = listKey(actor.id, 1, filters);
    await waitFor(() => expect(client.getQueryData(queryKey)?.items).toEqual([target]));
    const readsBeforeSave = listCalls().length;
    if (change === "activation") {
      await reviewActivation();
      await actions.click(screen.getByRole("button", { name: "Confirmar activación" }));
      await screen.findByText(/Cuenta activada\./u);
    } else {
      if (change === "role") await editRole();
      else {
        await selectTarget(); await screen.findByRole("dialog", { name: "Eva Ríos" }); await openEditor();
        await editor().findByRole("option", { name: /CafeRacer Sevilla/u });
        await actions.selectOptions(establishment(), otherEstablishment.id); await review();
      }
      await confirm(); await screen.findByText(/Rol y asignación actualizados/u);
    }
    await waitFor(() => expect(client.getQueryData(queryKey)?.items).toEqual(change === "assignment" ? [stored] : []));
    expect(listCalls().slice(readsBeforeSave)).toHaveLength(1);
    expect(client.getQueryState(other.queryKey).isInvalidated).toBe(true);
    expect(client.getQueryData(other.queryKey)).toEqual(representation);
  });

  it("blocks review while establishments are unavailable and retries only the authorized lookup", async () => {
    establishmentsResponse = () => problem(503);
    page(); await selectTarget(); await screen.findByRole("dialog", { name: "Eva Ríos" }); await openEditor();
    expect(await editor().findByRole("alert")).toHaveTextContent("No se han podido consultar los establecimientos");
    expect(establishment()).toBeDisabled();
    expect(form().getByRole("button", { name: "Revisar cambios" })).toBeDisabled();
    establishmentsResponse = () => Response.json({ items: [originalEstablishment, otherEstablishment] });
    await userEvent.setup().click(editor().getByRole("button", { name: "Reintentar establecimientos" }));
    await editor().findByRole("option", { name: originalEstablishment.tradeName });
    expect(establishment()).toBeEnabled();
    expect(establishment()).toHaveValue(originalEstablishment.id);
    expect(mutations()).toHaveLength(0);
    expect(fetch.mock.calls.filter(([url]) => url === "/api/v1/admin/establishments")).toHaveLength(2);
  });

  it("validates BIGINT text, confirms the session effect and sends both fields once with CSRF", async () => {
    page(); await selectTarget(); await screen.findByRole("dialog", { name: "Eva Ríos" }); await openEditor();
    const actions = userEvent.setup();
    await editor().findByRole("option", { name: originalEstablishment.tradeName });
    expect(establishment()).toHaveValue(originalEstablishment.id);
    const invalid = new Option("Inválido", "01"); establishment().add(invalid);
    await actions.selectOptions(establishment(), invalid.value); await review(); invalid.remove();
    expect(establishment()).toHaveAttribute("aria-invalid", "true"); expect(establishment()).toHaveFocus(); expect(mutations()).toHaveLength(0);
    await actions.selectOptions(establishment(), otherEstablishment.id); await review();
    expect(screen.getByText(/Las sesiones de esta cuenta dejarán de ser válidas/u)).toBeVisible(); expect(mutations()).toHaveLength(0);
    expect(screen.getByText(`Establecimiento: ${originalEstablishment.tradeName} → ${otherEstablishment.tradeName}.`)).toBeVisible();
    const button = screen.getByRole("button", { name: "Confirmar cambios" }); fireEvent.click(button); fireEvent.click(button);
    expect(await screen.findByText(/Rol y asignación actualizados/u)).not.toHaveFocus();
    expect(editButton()).toHaveFocus();
    expect(mutations()).toHaveLength(1);
    expect(mutations()[0][1]).toMatchObject({ credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": csrf } });
    expect(JSON.parse(mutations()[0][1].body)).toEqual({ administrativeRole: "establishment_manager", managedEstablishmentId: "9223372036854775807" });
    expect(client.getQueryData(detailKey(actor.id, target.id)).managedEstablishmentId).toBe("9223372036854775807");
    await openEditor(); await actions.selectOptions(establishment(), ""); await review(); await confirm();
    await waitFor(() => expect(mutations()).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Editar rol y asignación" })).not.toBeInTheDocument());
    expect(JSON.parse(mutations()[1][1].body)).toEqual({ administrativeRole: "establishment_manager", managedEstablishmentId: null });
    await openEditor(); await actions.selectOptions(role(), "");
    expect(editor().queryByRole("combobox", { name: "Establecimiento asignado" })).not.toBeInTheDocument();
    await review(); await confirm();
    await waitFor(() => expect(mutations()).toHaveLength(3));
    expect(JSON.parse(mutations()[2][1].body)).toEqual({ administrativeRole: null, managedEstablishmentId: null });
    await waitFor(() => expect(client.getQueryData(listKey(actor.id, 1)).items[0].administrativeRole).toBeNull());
  });

  it("supports cancellation and prevents removing the actor's own general-administrator role", async () => {
    page(); await editRole();
    await userEvent.setup().click(screen.getByRole("button", { name: "Volver al formulario" }));
    expect(mutations()).toHaveLength(0);
    expect(form().getByRole("button", { name: "Revisar cambios" })).toHaveFocus();
    await review();
    const confirmation = screen.getByRole("dialog", { name: "Confirmar cambio de administración" });
    fireEvent(confirmation, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(confirmation).not.toBeInTheDocument();
    expect(form().getByRole("button", { name: "Revisar cambios" })).toHaveFocus();
    expect(mutations()).toHaveLength(0);
    const discard = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const actions = userEvent.setup();
    await actions.click(editor().getByRole("button", { name: "Cerrar ventana" }));
    expect(role()).toHaveValue("general_administrator");
    await actions.click(editor().getByRole("button", { name: "Cerrar ventana" }));
    expect(discard).toHaveBeenCalledTimes(2);
    expect(editButton()).toHaveFocus();
    await actions.click(detail().getByRole("button", { name: "Cerrar ventana" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Ver cuenta de Ana Ríos" }));
    await screen.findByRole("dialog", { name: "Ana Ríos" });
    expect(detail("Ana Ríos").getByText("Administrador general")).toBeVisible();
    expect(detail("Ana Ríos").queryByRole("button", { name: "Editar rol y asignación" })).not.toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Administración de la cuenta" })).not.toBeInTheDocument();
    expect(validateAdministration({ administrativeRole: "general_administrator", managedEstablishmentId: "1" })).toHaveProperty("managedEstablishmentId");
    expect(validateAdministration({ administrativeRole: "admin", managedEstablishmentId: null })).toHaveProperty("administrativeRole");
  });

  it("handles entry errors, list errors/empty state and unavailable details with manual retries", async () => {
    sessionResponse = () => Promise.reject(new TypeError("private-marker")); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el acceso");
    sessionResponse = () => Response.json(authenticated); listResponse = () => problem(500);
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("listado");
    listResponse = () => collection([]);
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar listado" }));
    await screen.findByText("No hay usuarios en esta página.");
    listResponse = () => collection([stored]);
    await act(async () => { await client.invalidateQueries({ queryKey: listKey(actor.id, 1) }); });
    detailResponse = () => problem(404); await selectTarget();
    expect(await screen.findByRole("alert")).toHaveTextContent("La cuenta no está disponible");
    expect(screen.queryByRole("form", { name: "Administración de la cuenta" })).not.toBeInTheDocument();
    detailResponse = () => Response.json(stored); await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    await screen.findByRole("dialog", { name: "Eva Ríos" }); expect(screen.queryByText("private-marker")).not.toBeInTheDocument();
  });

  it.each([404, 409, 422])("keeps confirmed data and reports a safe %s rejection", async status => {
    patchResponse = () => problem(status, [{ source: "body", field: "/managedEstablishmentId" }]);
    page(); await editRole(); await confirm();
    expect(await screen.findByRole("alert")).toHaveTextContent(status === 404 ? "cuenta ya no está disponible" : status === 409 ? "protección de administradores" : "servidor ha rechazado");
    expect(client.getQueryData(detailKey(actor.id, target.id))).toEqual(target);
    expect(screen.queryByText("private-marker")).not.toBeInTheDocument(); expect(mutations()).toHaveLength(1);
  });

  it("recovers an uncertain outcome only by GET before allowing another edit and never replays PATCH", async () => {
    patchResponse = () => { stored = { ...stored, administrativeRole: "general_administrator", managedEstablishmentId: null }; throw new TypeError("private-marker"); };
    page(); await editRole(); await confirm();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el resultado");
    expect(role()).toBeDisabled(); expect(screen.getByRole("button", { name: "Ver cuenta de Ana Ríos" })).toBeDisabled();
    expect(form().getByRole("button", { name: "Revisar cambios" })).toBeDisabled();
    detailResponse = () => problem(500); await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("detalle de la cuenta"); expect(mutations()).toHaveLength(1);
    detailResponse = () => Response.json(stored); await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    await screen.findByText(/Estado actual comprobado/u); expect(role()).toHaveValue("general_administrator"); expect(role()).toBeEnabled();
    expect(editor().queryByRole("combobox", { name: "Establecimiento asignado" })).not.toBeInTheDocument();
    expect(mutations()).toHaveLength(1);
  });

  it.each([401, 403])("clears administrative data after a %s access failure", async status => {
    patchResponse = () => problem(status); page(); await editRole(); await confirm();
    if (status === 401) await screen.findByRole("form", { name: "Inicio de sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(screen.queryByText(target.email)).not.toBeInTheDocument(); expect(client.getQueryData(detailKey(actor.id, target.id))).toBeUndefined();
    expect(client.getQueryData(listKey(actor.id, 1))).toBeUndefined();
  });

  it.each(["role", "activation"])("ignores a late %s response after logout and cannot repopulate another identity's cache", async operation => {
    let resolve;
    const delayed = () => new Promise(done => { resolve = done; });
    patchResponse = delayed; activationResponse = delayed;
    page();
    if (operation === "role") { await editRole(); await confirm(); }
    else { await reviewActivation(); await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar activación" })); }
    await waitFor(() => expect(resolve).toBeTypeOf("function"));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await screen.findByRole("form", { name: "Inicio de sesión" });
    await act(async () => resolve(Response.json(operation === "activation" ? { ...target, active: true }
      : { ...target, administrativeRole: "general_administrator", managedEstablishmentId: null })));
    expect(screen.queryByText(target.email)).not.toBeInTheDocument(); expect(client.getQueryData(detailKey(actor.id, target.id))).toBeUndefined();
    expect(client.getQueryData(listKey(actor.id, 1))).toBeUndefined();
  });

  it("confirms activation only for inactive accounts, submits once with CSRF and updates detail/list without changing role", async () => {
    page(); await reviewActivation();
    expect(screen.getByText(/No se restaurarán reservas ni sesiones anteriores/u)).toBeVisible(); expect(activations()).toHaveLength(0);
    await userEvent.setup().click(screen.getByRole("button", { name: "Volver al formulario" }));
    expect(activations()).toHaveLength(0);
    await userEvent.setup().click(screen.getByRole("button", { name: "Activar cuenta", exact: true }));
    const confirmActivation = screen.getByRole("button", { name: "Confirmar activación" });
    expect(confirmActivation).toHaveFocus(); fireEvent.click(confirmActivation); fireEvent.click(confirmActivation);
    expect(await screen.findByText(/Cuenta activada\./u)).not.toHaveFocus();
    expect(activations()).toHaveLength(1); expect(mutations()).toHaveLength(0);
    expect(activations()[0][1]).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": csrf } });
    expect(activations()[0][1].body).toBeUndefined();
    expect(client.getQueryData(detailKey(actor.id, target.id))).toEqual({ ...target, active: true });
    await waitFor(() => expect(client.getQueryData(listKey(actor.id, 1)).items[0].active).toBe(true));
    expect(screen.queryByRole("button", { name: "Activar cuenta", exact: true })).not.toBeInTheDocument();
    expect(detail().getByText("Gestor de establecimiento")).toBeVisible(); expect(detail().getByText(originalEstablishment.tradeName)).toBeVisible();
  });

  it("reports an already-active conflict and checks the actual state before another operation", async () => {
    activationResponse = () => { stored = { ...stored, active: true }; return problem(409); };
    page(); await reviewActivation(); await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar activación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("La cuenta ya está activa");
    expect(editButton()).toBeDisabled(); expect(client.getQueryData(detailKey(actor.id, target.id)).active).toBe(false);
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    await screen.findByText(/Estado actual comprobado/u); expect(editButton()).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Activar cuenta", exact: true })).not.toBeInTheDocument(); expect(activations()).toHaveLength(1);
  });

  it("recovers uncertain activation by reading the account, never replaying POST or enabling a role change first", async () => {
    activationResponse = () => { stored = { ...stored, active: true }; throw new TypeError("private-marker"); };
    page(); await reviewActivation(); await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar activación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el resultado");
    expect(editButton()).toBeDisabled(); expect(screen.queryByRole("button", { name: "Revisar cambios" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver cuenta de Ana Ríos" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    await screen.findByText(/Estado actual comprobado/u);
    expect(client.getQueryData(detailKey(actor.id, target.id)).active).toBe(true); expect(editButton()).toBeEnabled();
    expect(activations()).toHaveLength(1); expect(mutations()).toHaveLength(0); expect(screen.queryByText("private-marker")).not.toBeInTheDocument();
  });
  it("requires explicit deactivation, preserves role, updates both views and permits reactivation", async () => {
    stored = { ...target, active: true }; const invalidate = vi.spyOn(client, "invalidateQueries"); page(); await selectTarget();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
    expect(screen.getByText(/inicio sea estrictamente posterior al instante de desactivación/u)).toBeVisible();
    expect(screen.getByText(/Se conservarán las reservas ya iniciadas, las históricas y los movimientos/u)).toBeVisible();
    expect(screen.getByText(/se invalidarán sus sesiones/u)).toBeVisible();
    expect(deactivations()).toHaveLength(0);
    const button = screen.getByRole("button", { name: "Confirmar desactivación" }); fireEvent.click(button); fireEvent.click(button);
    expect(await screen.findByText(/Cuenta desactivada\./u)).toBeVisible();
    expect(deactivations()).toHaveLength(1); expect(deactivations()[0][1].body).toBeUndefined();
    expect(deactivations()[0][1].headers["X-CSRF-Token"]).toBe(csrf);
    expect(client.getQueryData(detailKey(actor.id, target.id))).toEqual({ ...target, active: false });
    expect(invalidate.mock.calls.some(([options]) => typeof options.predicate === "function" &&
      options.predicate({ queryKey: ["private", "parking", actor.id] }) && !options.predicate({ queryKey: ["private", "parking", "99"] }))).toBe(true);
    await waitFor(() => expect(client.getQueryData(listKey(actor.id, 1)).items[0].active).toBe(false));
    expect(detail().getByText("Gestor de establecimiento")).toBeVisible(); expect(detail().getByText(originalEstablishment.tradeName)).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Activar cuenta" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar activación" }));
    expect(await screen.findByText(/Cuenta activada\./u)).toBeVisible(); expect(activations()).toHaveLength(1);
  });
  it("never offers self-deactivation", async () => {
    page(); await userEvent.setup().click(await screen.findByRole("button", { name: "Ver cuenta de Ana Ríos" }));
    await screen.findByRole("dialog", { name: "Ana Ríos" });
    expect(screen.queryByRole("button", { name: "Desactivar cuenta" })).not.toBeInTheDocument();
  });
  it.each([409, 404])("requires inspection after deactivation rejection %s", async status => {
    stored = { ...target, active: true }; deactivationResponse = () => problem(status);
    page(); await selectTarget(); await userEvent.setup().click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(status === 409 ? "conflicto" : "no está disponible");
    expect(editButton()).toBeDisabled(); await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    expect(await screen.findByText(/Estado actual comprobado/u)).toBeVisible(); expect(deactivations()).toHaveLength(1);
  });
  it("keeps uncertain deactivation protected through a failed GET and checks again without another POST", async () => {
    stored = { ...target, active: true };
    deactivationResponse = () => { stored = { ...stored, active: false }; throw new TypeError("private-marker"); };
    page(); await selectTarget(); await userEvent.setup().click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el resultado");
    detailResponse = () => problem(503); await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar");
    expect(screen.getByRole("button", { name: "Ver cuenta de Ana Ríos" })).toBeDisabled();
    detailResponse = () => Response.json(stored); await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar cuenta" }));
    await screen.findByText(/Estado actual comprobado/u); expect(client.getQueryData(detailKey(actor.id, target.id)).active).toBe(false);
    expect(deactivations()).toHaveLength(1); expect(screen.queryByText("private-marker")).not.toBeInTheDocument();
  });
  it("does not send deactivation when the session changes while obtaining CSRF", async () => {
    stored = { ...target, active: true }; let resolve;
    csrfResponse = () => new Promise(done => { resolve = done; });
    page(); await selectTarget(); await userEvent.setup().click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    await waitFor(() => expect(resolve).toBeTypeOf("function"));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await act(async () => resolve(Response.json({ csrfToken: csrf })));
    expect(deactivations()).toHaveLength(0); expect(client.getQueryData(detailKey(actor.id, target.id))).toBeUndefined();
  });

  it.each([401, 403])("clears private data after a %s deactivation rejection", async status => {
    stored = { ...target, active: true }; deactivationResponse = () => problem(status);
    page(); await selectTarget(); await userEvent.setup().click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    if (status === 401) await screen.findByRole("form", { name: "Inicio de sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(client.getQueryData(detailKey(actor.id, target.id))).toBeUndefined(); expect(deactivations()).toHaveLength(1);
  });

  it("treats an invalid successful deactivation response as uncertain", async () => {
    stored = { ...target, active: true }; deactivationResponse = () => Response.json(stored);
    page(); await selectTarget(); await userEvent.setup().click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el resultado");
    expect(screen.getByRole("button", { name: "Ver cuenta de Ana Ríos" })).toBeDisabled();
    expect(deactivations()).toHaveLength(1); expect(screen.getByRole("button", { name: "Comprobar cuenta" })).toBeVisible();
  });

});
