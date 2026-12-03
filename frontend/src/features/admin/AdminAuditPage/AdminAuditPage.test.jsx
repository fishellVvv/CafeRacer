import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { sessionKey } from "../../auth/session.js";
import { auditKey } from "./audit.js";

const actor = { id: "25", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const session = { authenticated: true, user: actor };
const record = { id: "9223372036854775807", occurredAt: "2030-01-01T12:00:00.000001Z", operationType: "update", origin: "human",
  responsibleUser: { id: "9007199254740993", name: "Autor", lastName: "Actual" }, systemOrigin: null, resource: { type: "route", id: "9007199254740994" } };
const detail = { ...record, changeSummary: "Cambio descriptivo", previousValues: null, newValues: { name: "<img src=x onerror=alert(1)>", images: [{ fileId: "31", isPrimary: true, sortOrder: 2 }] } };
const collection = (items = [record], page = 1, hasNextPage = false) => Response.json({ items, pagination: { page, pageSize: 20, hasNextPage } });
const failure = status => Response.json({ status, detail: "Error" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, fetch, sessionReply, listReply, detailReply;
const mount = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
beforeEach(() => {
  window.history.replaceState(null, "", "/admin/trazabilidad");
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  sessionReply = () => Response.json(session); listReply = () => collection(); detailReply = () => Response.json(detail);
  fetch = vi.fn((url, options) => {
    if (url === "/api/v1/auth/session") return Promise.resolve(sessionReply());
    if (url.includes("operation-records?")) return Promise.resolve(listReply(url, options));
    if (url.endsWith(record.id)) return Promise.resolve(detailReply(url, options));
    throw new Error(`Unexpected request ${url}`);
  }); vi.stubGlobal("fetch", fetch);
});
afterEach(() => { client.clear(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });
it("verifies session before private reads and integrates the active navigation", async () => {
  client.setQueryData(sessionKey, session); let resolve;
  sessionReply = () => new Promise(done => { resolve = done; }); mount();
  await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  expect(screen.queryByRole("button", { name: `Ver operación ${record.id}` })).not.toBeInTheDocument();
  await act(async () => resolve(Response.json(session)));
  expect(await screen.findByRole("button", { name: `Ver operación ${record.id}` })).toBeVisible();
  expect(screen.getByRole("link", { name: "Trazabilidad" })).toHaveAttribute("aria-current", "page");
  expect(client.getQueryCache().find({ queryKey: [...auditKey(actor.id), "list", 1, {}] }).meta.private).toBe(true);
});
it.each([null, "establishment_manager"])("denies role %s without private queries", async administrativeRole => {
  sessionReply = () => Response.json({ authenticated: true, user: { ...actor, administrativeRole } }); mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch).toHaveBeenCalledOnce();
});
it("shows safe stored detail, absent history and BIGINT identifiers using GET only", async () => {
  const user = userEvent.setup();
  mount();
  const row = await screen.findByRole("button", { name: `Ver operación ${record.id}` });
  expect(row).toHaveAccessibleDescription(`Modificación Ruta ${record.resource.id} Autor Actual 01/01/2030 13:00`);
  expect(row).toHaveTextContent(record.id);
  expect(row).not.toHaveTextContent(record.responsibleUser.id);
  await user.click(row);
  const dialog = screen.getByRole("dialog", { name: `Operación ${record.id}` });
  const modal = within(dialog);
  expect(await modal.findByText("Cambio descriptivo")).toBeVisible();
  expect(modal.getByText("01/01/2030 13:00")).toHaveAttribute("datetime", record.occurredAt);
  expect(modal.getByText(record.responsibleUser.id)).toBeVisible();
  expect(modal.getByText(/<img src=x/)).toBeVisible(); expect(document.querySelector("img[src=x]")).toBeNull();
  expect(modal.getByText("No se conservaron estos valores.")).toBeVisible();
  fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
  expect(dialog).not.toBeInTheDocument();
  expect(row).toHaveFocus();
  expect(fetch.mock.calls.every(([, options]) => !options.method || options.method === "GET")).toBe(true);
  expect(fetch.mock.calls.every(([, options]) => !Object.keys(options.headers ?? {}).some(key => key.toLowerCase() === "x-csrf-token"))).toBe(true);
});
it("paginates to an empty page and displays automatic origins", async () => {
  const automated = { ...record, responsibleUser: null, origin: "system", systemOrigin: "maintenance" };
  listReply = url => url.includes("page=2") ? collection([], 2) : collection([automated], 1, true);
  detailReply = () => Response.json({ ...detail, ...automated });
  mount(); expect(await screen.findByText("Sistema · maintenance")).toBeVisible();
  const row = screen.getByRole("button", { name: `Ver operación ${record.id}` });
  await userEvent.click(row);
  const modal = within(screen.getByRole("dialog", { name: `Operación ${record.id}` }));
  expect(await modal.findByText("Sistema · maintenance")).toBeVisible();
  expect(modal.getByText("No aplica")).toBeVisible();
  await userEvent.click(modal.getByRole("button", { name: "Cerrar ventana" }));
  expect(row).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
  expect(await screen.findByText("No hay operaciones en esta página.")).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url === "/api/v1/admin/operation-records?page=2&pageSize=20")).toBe(true);
  expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Anterior" })); expect(await screen.findByText("Sistema · maintenance")).toBeVisible();
});
it("combines server filters, debounces the responsible search and resets pagination", async () => {
  const user = userEvent.setup();
  const queries = [];
  listReply = url => {
    const params = new URLSearchParams(url.split("?")[1]);
    queries.push(Object.fromEntries(params));
    return collection(params.has("responsible") ? [] : [record], Number(params.get("page")), true);
  };
  mount();
  await screen.findByRole("button", { name: `Ver operación ${record.id}` });
  const filters = within(screen.getByRole("group", { name: "Filtros de trazabilidad" }));
  await user.selectOptions(filters.getByLabelText("Operación"), "update");
  await waitFor(() => expect(queries.at(-1)).toEqual({ page: "1", pageSize: "20", operationType: "update" }));
  await user.selectOptions(filters.getByLabelText("Entidad"), "route");
  await waitFor(() => expect(queries.at(-1)).toMatchObject({ resourceType: "route" }));
  await user.selectOptions(filters.getByLabelText("Periodo"), "last7");
  await waitFor(() => expect(queries.at(-1)).toMatchObject({ period: "last7" }));
  await user.click(await screen.findByRole("button", { name: "Siguiente" }));
  expect(await screen.findByText("Página 2")).toBeVisible();

  const responsible = filters.getByRole("searchbox", { name: "Responsable" });
  fireEvent.change(responsible, { target: { value: "Aut" } });
  fireEvent.change(responsible, { target: { value: "  Autor Actual%  " } });
  expect(queries.at(-1)).toMatchObject({ page: "2" });
  expect(await screen.findByText("No hay operaciones en esta página.")).toBeVisible();
  expect(queries.filter(query => query.responsible !== undefined)).toEqual([{
    page: "1", pageSize: "20", responsible: "Autor Actual%", operationType: "update", resourceType: "route", period: "last7",
  }]);
  expect(await screen.findByText("Página 1")).toBeVisible();
  const key = [...auditKey(actor.id), "list", 1, {
    responsible: "Autor Actual%", operationType: "update", resourceType: "route", period: "last7",
  }];
  expect(client.getQueryCache().find({ queryKey: key }).meta.private).toBe(true);
});
it("sends calendar dates only for a valid custom period and removes them on switching presets", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("button", { name: `Ver operación ${record.id}` });
  const period = screen.getByLabelText("Periodo");
  expect(screen.queryByLabelText("Desde")).not.toBeInTheDocument();
  await user.selectOptions(period, "custom");
  fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2030-10-27" } });
  fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2030-10-26" } });
  expect(screen.getByRole("alert")).toHaveTextContent("Hasta debe ser igual o posterior a Desde.");
  expect(fetch.mock.calls.some(([url]) => url.includes("to=2030-10-26"))).toBe(false);
  fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2030-10-27" } });
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("page=1&pageSize=20&from=2030-10-27&to=2030-10-27"))).toBe(true));
  await user.selectOptions(period, "today");
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("page=1&pageSize=20&period=today"))).toBe(true));
  expect(screen.queryByLabelText("Hasta")).not.toBeInTheDocument();
});
it("preserves complete JSON with nested values, nulls and long text in both comparison blocks", async () => {
  const previousValues = { nested: { path: [1, null] }, title: null };
  const newValues = { nested: { path: [1, "x".repeat(300)] }, title: "Título\nactualizado", metadata: {} };
  detailReply = () => Response.json({ ...detail, previousValues, newValues });
  mount();
  await userEvent.click(await screen.findByRole("button", { name: `Ver operación ${record.id}` }));
  const modal = within(screen.getByRole("dialog", { name: `Operación ${record.id}` }));
  const before = await modal.findByRole("region", { name: "Valores anteriores" });
  const after = modal.getByRole("region", { name: "Valores nuevos" });
  expect(before.querySelector("pre").textContent).toBe(JSON.stringify(previousValues, null, 2));
  expect(after.querySelector("pre").textContent).toBe(JSON.stringify(newValues, null, 2));
});
it("recovers list errors and rejects incompatible responses", async () => {
  listReply = () => Response.json({ items: [{ ...record, id: 123 }], pagination: { page: 1, pageSize: 20, hasNextPage: false } });
  mount(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar el historial");
  listReply = () => collection(); await userEvent.click(screen.getByRole("button", { name: "Reintentar listado" }));
  expect(await screen.findByRole("button", { name: `Ver operación ${record.id}` })).toBeVisible();
});
it("shows pending detail and handles missing detail with a GET retry", async () => {
  let resolve; detailReply = () => new Promise(done => { resolve = done; }); mount();
  await userEvent.click(await screen.findByRole("button", { name: `Ver operación ${record.id}` }));
  expect(await screen.findByText("Cargando detalle…")).toBeVisible();
  await act(async () => resolve(failure(404)));
  expect(await screen.findByRole("alert")).toHaveTextContent("no está disponible");
  detailReply = () => Response.json(detail); await userEvent.click(screen.getByRole("button", { name: "Reintentar detalle" }));
  expect(await screen.findByText("Cambio descriptivo")).toBeVisible();
});
it("aborts an obsolete detail when changing pages", async () => {
  let signal, resolve;
  listReply = url => url.includes("page=2") ? collection([], 2) : collection([record], 1, true);
  detailReply = (_url, options) => { signal = options.signal; return new Promise(done => { resolve = done; }); };
  mount(); await userEvent.click(await screen.findByRole("button", { name: `Ver operación ${record.id}` }));
  await screen.findByText("Cargando detalle…");
  await userEvent.click(screen.getByRole("button", { name: "Cerrar ventana" }));
  await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
  expect(await screen.findByText("No hay operaciones en esta página.")).toBeVisible();
  expect(signal.aborted).toBe(true);
  await act(async () => resolve(Response.json(detail)));
  expect(screen.queryByText("Cambio descriptivo")).not.toBeInTheDocument();
});
it.each([401, 403])("clears private caches on detail status %s", async status => {
  detailReply = () => failure(status); mount();
  await userEvent.click(await screen.findByRole("button", { name: `Ver operación ${record.id}` }));
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: auditKey(actor.id) })).toHaveLength(0));
  expect(screen.queryByText("Cambio descriptivo")).not.toBeInTheDocument();
});
