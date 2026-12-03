import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { sessionKey } from "../../auth/session.js";
import { auditKey } from "./audit.js";

const actor = { id: "25", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const session = { authenticated: true, user: actor };
const record = { id: "9223372036854775807", occurredAt: "2030-01-01T12:00:00.000001Z", operationType: "update", origin: "human",
  responsibleUser: { id: "9007199254740993", name: "Autor", lastName: "Actual" }, systemOrigin: null, resource: { type: "route", id: "9007199254740993" } };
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
  expect(screen.queryByText(`Operación ${record.id}`)).not.toBeInTheDocument();
  await act(async () => resolve(Response.json(session)));
  expect(await screen.findByRole("button", { name: `Ver operación ${record.id}` })).toBeVisible();
  expect(screen.getByRole("link", { name: "Trazabilidad" })).toHaveAttribute("aria-current", "page");
  expect(client.getQueryCache().find({ queryKey: [...auditKey(actor.id), "list", 1] }).meta.private).toBe(true);
});
it.each([null, "establishment_manager"])("denies role %s without private queries", async administrativeRole => {
  sessionReply = () => Response.json({ authenticated: true, user: { ...actor, administrativeRole } }); mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch).toHaveBeenCalledOnce();
});
it("shows safe stored detail, absent history and BIGINT identifiers using GET only", async () => {
  mount(); await userEvent.click(await screen.findByRole("button", { name: `Ver operación ${record.id}` }));
  expect(await screen.findByText("Cambio descriptivo")).toBeVisible();
  expect(screen.getByText(/<img src=x/)).toBeVisible(); expect(document.querySelector("img[src=x]")).toBeNull();
  expect(screen.getByText("No se conservaron estos valores.")).toBeVisible();
  expect(screen.getByRole("dialog", { name: "Detalle de operación" })).toBeVisible();
  expect(fetch.mock.calls.every(([, options]) => !options.method || options.method === "GET")).toBe(true);
  expect(fetch.mock.calls.every(([, options]) => !Object.keys(options.headers ?? {}).some(key => key.toLowerCase() === "x-csrf-token"))).toBe(true);
});
it("paginates to an empty page and displays automatic origins", async () => {
  listReply = url => url.includes("page=2") ? collection([], 2) : collection([{ ...record, responsibleUser: null, origin: "system", systemOrigin: "maintenance" }], 1, true);
  mount(); expect(await screen.findByText("Sistema · maintenance")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
  expect(await screen.findByText("No hay operaciones en esta página.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Anterior" })); expect(await screen.findByText("Sistema · maintenance")).toBeVisible();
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
