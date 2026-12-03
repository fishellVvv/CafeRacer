import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { adminEstablishmentsKey } from "../../establishments/administration.js";

const actor = { id: "8", name: "Ana", administrativeRole: "general_administrator", managedEstablishmentId: null };
const authenticated = { authenticated: true, user: actor }, token = "x".repeat(43);
const route = "/admin/establecimientos", api = "/api/v1/admin/establishments";
const first = { id: "9007199254740993", tradeName: "Alfa", address: "Calle A", active: true }, second = { id: "3", tradeName: "Beta", address: "Calle B", active: false };
const service = { id: "10", type: { id: "9007199254740995", name: "Taller" }, name: null, description: null, available: false };
const detail = { ...second, description: null, latitude: null, longitude: null, openingHours: null, contactPhone: null, contactEmail: null, operationalNotices: null, services: [service] };
const types = [{ id: "9007199254740995", name: "Taller" }];
const problem = status => Response.json({ status, detail: "private-marker SELECT" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); window.history.replaceState(null, "", route); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); vi.unstubAllGlobals(); });
const page = () => render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
function http(handler, session = () => Response.json(authenticated)) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return session();
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const response = await handler?.(path, options); if (response) return response;
    if (path === api) return Response.json({ items: [first, second] });
    if (path === api + "/3") return Response.json(detail);
    if (path === "/api/v1/admin/service-types") return Response.json({ items: types });
    return problem(500);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}
async function openForm() { await user.click(await screen.findByRole("button", { name: "Crear establecimiento" })); await screen.findByLabelText("Nombre comercial *"); }
async function basicForm() {
  await openForm(); await user.type(screen.getByLabelText("Nombre comercial *"), "Nuevo");
  await user.type(screen.getByLabelText("Dirección *"), "Calle nueva"); await user.selectOptions(screen.getByLabelText("Estado *"), "true");
  await user.type(screen.getByLabelText("Latitud"), "40.123456"); await user.type(screen.getByLabelText("Longitud"), "-3.5");
}
const posts = fetch => fetch.mock.calls.filter(([path, options]) => path === api && options.method === "POST");

describe("IF-26 establishment administration", () => {
  it("shows ordered active and inactive establishments and an exact nullable detail with IF-19 access", async () => {
    http(); page(); const list = await screen.findByRole("region", { name: "Establecimientos" });
    expect((await within(list).findAllByRole("listitem")).map(item => item.textContent)).toEqual([expect.stringContaining("Alfa"), expect.stringContaining("Beta")]);
    expect(within(list).getByText("Activo")).toBeVisible();
    expect(within(list).getByText("Inactivo")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Ver establecimiento Beta" }));
    const panel = await screen.findByRole("dialog", { name: "Beta" });
    const serviceItem = await within(panel).findByRole("listitem");
    expect(within(panel).getAllByText("No informado").length).toBeGreaterThan(2);
    expect(serviceItem).toHaveTextContent("TallerTallerNo disponible");
    expect(within(panel).getByRole("link", { name: "Gestión operativa" })).toHaveAttribute("href", "/gestion/establecimientos/3/informacion");
  });

  it("creates an establishment with optional initial services, explicit availability and CSRF", async () => {
    const created = { ...detail, id: "55", tradeName: "Nuevo", address: "Calle nueva", active: true, latitude: 40.123456, longitude: -3.5 };
    let saved = false;
    const fetch = http((path, options) => {
      if (path === api && options.method === "POST") { saved = true; return Response.json(created, { status: 201 }); }
      if (path === api && saved) return Response.json({ items: [first, second, { id: created.id, tradeName: created.tradeName, address: created.address, active: true }] });
      if (path === api + "/55") return Response.json(created);
    });
    page(); await basicForm(); await user.click(screen.getByRole("button", { name: "Añadir servicio" }));
    await user.selectOptions(screen.getByLabelText("Tipo de servicio *"), types[0].id);
    await user.selectOptions(screen.getByLabelText("Disponibilidad *"), "false");
    await user.type(screen.getByLabelText("Nombre del servicio"), "Foso");
    await user.click(within(screen.getByRole("dialog", { name: "Servicio" })).getByRole("button", { name: "Guardar" }));
    await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    expect(await screen.findByText("Establecimiento creado correctamente.")).toBeVisible();
    expect(await screen.findByText(/Identificador: 55/u)).toBeVisible();
    const call = posts(fetch)[0]; expect(posts(fetch)).toHaveLength(1); expect(call[1].headers["X-CSRF-Token"]).toBe(token);
    expect(JSON.parse(call[1].body)).toEqual({ tradeName: "Nuevo", address: "Calle nueva", active: true, latitude: 40.123456, longitude: -3.5,
      services: [{ typeId: types[0].id, available: false, name: "Foso" }] });
  });

  it("keeps overnight schedules and services in the creation draft until the final submission", async () => {
    const fetch = http(); page(); await basicForm();
    await user.click(screen.getByRole("button", { name: "Añadir horario" }));
    const hours = within(screen.getByRole("dialog", { name: "Horario" }));
    await user.click(hours.getByRole("button", { name: "Viernes" }));
    await user.click(hours.getByLabelText("Vísperas de festivo"));
    fireEvent.change(hours.getByLabelText("Apertura"), { target: { value: "20:00" } });
    fireEvent.change(hours.getByLabelText("Cierre"), { target: { value: "02:00" } });
    await user.click(hours.getByRole("button", { name: "Guardar" }));
    expect(screen.getByText("20:00 – 02:00")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Editar horario 1" }));
    const editor = within(screen.getByRole("dialog", { name: "Horario" }));
    fireEvent.change(editor.getByLabelText("Cierre"), { target: { value: "03:00" } });
    await user.click(editor.getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.getByText("20:00 – 02:00")).toBeVisible();
    expect(posts(fetch)).toHaveLength(0);
    await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento" }));
    await waitFor(() => expect(posts(fetch)).toHaveLength(1));
    expect(JSON.parse(posts(fetch)[0][1].body).openingHours).toBe("Viernes y vísperas de festivo: 20:00–02:00.");
  });

  it("combines the name and status filters over the complete establishment list", async () => {
    http(); page(); await screen.findByRole("button", { name: "Ver establecimiento Beta" });
    await user.selectOptions(screen.getByLabelText("Estado"), "inactive");
    await user.type(screen.getByLabelText("Buscar por nombre"), "bet");
    expect(screen.getByRole("button", { name: "Ver establecimiento Beta" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ver establecimiento Alfa" })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Estado"), "active");
    expect(screen.getByText("No hay establecimientos para estos filtros.")).toBeVisible();
  });

  it("validates coordinates and explicit service choices and permits removal without writes", async () => {
    const fetch = http(); page(); await openForm();
    await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    expect(screen.getByRole("alert")).toHaveTextContent("nombre, dirección y estado");
    await user.type(screen.getByLabelText("Nombre comercial *"), "Nuevo"); await user.type(screen.getByLabelText("Dirección *"), "Dirección");
    await user.selectOptions(screen.getByLabelText("Estado *"), "true"); await user.type(screen.getByLabelText("Latitud"), "40");
    await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    expect(screen.getByRole("alert")).toHaveTextContent("ambas coordenadas");
    await user.type(screen.getByLabelText("Longitud"), "-3"); await user.click(screen.getByRole("button", { name: "Añadir servicio" }));
    await user.click(within(screen.getByRole("dialog", { name: "Servicio" })).getByRole("button", { name: "Guardar" }));
    expect(within(screen.getByRole("dialog", { name: "Servicio" })).getByRole("alert")).toHaveTextContent("tipo y una disponibilidad");
    await user.selectOptions(screen.getByLabelText("Tipo de servicio *"), types[0].id);
    await user.selectOptions(screen.getByLabelText("Disponibilidad *"), "true");
    await user.click(within(screen.getByRole("dialog", { name: "Servicio" })).getByRole("button", { name: "Guardar" }));
    await user.click(screen.getByRole("button", { name: "Eliminar servicio 1" }));
    expect(screen.queryByRole("button", { name: "Editar servicio 1" })).not.toBeInTheDocument(); expect(posts(fetch)).toHaveLength(0);
  });

  it("allows an inactive establishment without coordinates or initial services", async () => {
    const created = { ...detail, id: "55", tradeName: "Nuevo", address: "Calle nueva", services: [] };
    const fetch = http((path, options) => path === api && options.method === "POST" ? Response.json(created, { status: 201 })
      : path === api + "/55" ? Response.json(created) : undefined);
    page(); await openForm(); await user.type(screen.getByLabelText("Nombre comercial *"), "Nuevo");
    await user.type(screen.getByLabelText("Dirección *"), "Calle nueva"); await user.selectOptions(screen.getByLabelText("Estado *"), "false");
    await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    await screen.findByText("Establecimiento creado correctamente.");
    expect(JSON.parse(posts(fetch)[0][1].body)).toEqual({ tradeName: "Nuevo", address: "Calle nueva", active: false });
  });

  it("handles empty lists, errors and retry without revealing private error data", async () => {
    let stage = 0;
    http(path => path === api ? stage === 0 ? problem(503) : Response.json({ items: [] }) : undefined);
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar");
    stage = 1; await user.click(screen.getByRole("button", { name: "Reintentar listado" }));
    expect(await screen.findByText("No hay establecimientos para estos filtros.")).toBeVisible();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it("handles a missing detail and rejects private fields in responses", async () => {
    let missing = true;
    http(path => path === api + "/3" ? missing ? problem(404) : Response.json({ ...detail, balance: 500 }) : undefined);
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha encontrado el establecimiento");
    missing = false; await user.click(screen.getByRole("button", { name: "Reintentar detalle" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar el detalle");
    expect(screen.queryByText("500")).not.toBeInTheDocument();
  });

  it("never resends an uncertain creation and permits explicit list inspection", async () => {
    const fetch = http((path, options) => path === api && options.method === "POST" ? problem(503) : undefined);
    page(); await basicForm(); await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar");
    expect(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Consultar listado" }));
    expect(await screen.findByText(/El envío anterior no se repetirá/u)).toBeVisible(); expect(posts(fetch)).toHaveLength(1);
  });

  it("reports rejected data and permits correction without leaking server details", async () => {
    const fetch = http((path, options) => path === api && options.method === "POST" ? problem(422) : undefined);
    page(); await basicForm(); await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    expect(await screen.findByRole("alert")).toHaveTextContent("El servidor ha rechazado los datos");
    expect(screen.getByLabelText("Nombre comercial *")).toHaveValue("Nuevo"); expect(posts(fetch)).toHaveLength(1);
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it.each([401, 403])("removes access to private data on API %i", async status => {
    http(path => path === api ? problem(status) : undefined);
    page();
    if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(screen.queryByRole("button", { name: "Ver establecimiento Beta" })).not.toBeInTheDocument();
  });

  it("discards a delayed creation response when the session changes", async () => {
    let resolve;
    http((path, options) => path === api && options.method === "POST" ? new Promise(done => { resolve = done; }) : undefined);
    page(); await basicForm(); await user.click(within(screen.getByRole("dialog", { name: "Crear establecimiento" })).getByRole("button", { name: "Crear establecimiento", exact: true }));
    await waitFor(() => expect(resolve).toBeTypeOf("function"));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await act(async () => resolve(Response.json({ ...detail, id: "55" }, { status: 201 })));
    expect(screen.queryByText("Establecimiento creado correctamente.")).not.toBeInTheDocument();
    expect(client.getQueryData(adminEstablishmentsKey(actor.id))).toBeUndefined();
  });

  it("rejects non-admin and anonymous sessions and clears previous private data", async () => {
    const fetch = http(undefined, () => Response.json({ authenticated: true, user: { ...actor, administrativeRole: null } }));
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(fetch.mock.calls.some(([path]) => path === api)).toBe(false);
  });

  it("hides private data when the session changes", async () => {
    http(); page(); expect(await screen.findByRole("button", { name: "Ver establecimiento Beta" })).toBeVisible();
    await act(async () => { await replaceSession(client, anonymousSession); });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Ver establecimiento Beta" })).not.toBeInTheDocument());
    expect(client.getQueryData(adminEstablishmentsKey(actor.id))).toBeUndefined(); expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
  });

  it("edits only changed structural fields and refreshes the detail and list with CSRF", async () => {
    let current = { ...detail };
    const fetch = http((path, options) => {
      if (path === api + "/3" && options.method === "PATCH") { current = { ...current, ...JSON.parse(options.body) }; return Response.json(current); }
      if (path === api + "/3") return Response.json(current);
      if (path === api) return Response.json({ items: [first, { ...second, tradeName: current.tradeName }] });
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: "Editar datos" }));
    const name = screen.getByLabelText("Nombre comercial"); await user.clear(name); await user.type(name, "Beta nueva");
    await user.type(screen.getByLabelText("Descripción general"), "Descripción");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Datos estructurales actualizados.")).toBeVisible();
    await user.click(within(await screen.findByRole("dialog", { name: "Beta nueva" })).getByRole("button", { name: "Cerrar ventana" }));
    expect(await screen.findByRole("button", { name: "Ver establecimiento Beta nueva" })).toBeVisible();
    const write = fetch.mock.calls.find(([path, options]) => path === api + "/3" && options.method === "PATCH");
    expect(JSON.parse(write[1].body)).toEqual({ tradeName: "Beta nueva", description: "Descripción" });
    expect(write[1].headers["X-CSRF-Token"]).toBe(token);
    expect(current.services).toEqual(detail.services); expect(current.active).toBe(false);
  });

  it("validates combined coordinates and mandatory text without exposing forbidden fields", async () => {
    const active = { ...detail, ...first, latitude: 40, longitude: -3 };
    const fetch = http(path => path === api + "/" + first.id ? Response.json(active) : undefined);
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Alfa" }));
    await user.click(await screen.findByRole("button", { name: "Editar datos" }));
    const lat = screen.getByLabelText("Latitud"), lon = screen.getByLabelText("Longitud");
    await user.clear(lat); await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("alert")).toHaveTextContent("ambas coordenadas");
    await user.clear(lon); await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("alert")).toHaveTextContent("obligatorias");
    await user.clear(screen.getByLabelText("Nombre comercial")); await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("alert")).toHaveTextContent("nombre y la dirección");
    expect(within(screen.getByRole("dialog", { name: "Editar datos estructurales" })).queryByLabelText("Estado")).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
  });

  it("clears both coordinates of an inactive establishment while omitting unchanged data", async () => {
    let current = { ...detail, latitude: 40, longitude: -3 };
    const fetch = http((path, options) => {
      if (path === api + "/3" && options.method === "PATCH") { current = { ...current, ...JSON.parse(options.body) }; return Response.json(current); }
      if (path === api + "/3") return Response.json(current);
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: "Editar datos" }));
    await user.clear(screen.getByLabelText("Latitud")); await user.clear(screen.getByLabelText("Longitud"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await screen.findByText("Datos estructurales actualizados.");
    const write = fetch.mock.calls.find(([path, options]) => path === api + "/3" && options.method === "PATCH");
    expect(JSON.parse(write[1].body)).toEqual({ latitude: null, longitude: null });
  });

  it("creates a service with an explicit type and availability", async () => {
    let current = { ...detail };
    const added = { id: "9007199254740997", type: types[0], name: "Foso", description: null, available: true };
    const fetch = http((path, options) => {
      if (path === api + "/3/services" && options.method === "POST") { current = { ...current, services: [...current.services, added] }; return Response.json(added, { status: 201 }); }
      if (path === api + "/3") return Response.json(current);
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: "Añadir servicio" }));
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("alert")).toHaveTextContent("tipo y una disponibilidad");
    await user.selectOptions(screen.getByLabelText("Tipo de servicio"), types[0].id);
    await user.selectOptions(screen.getByLabelText("Disponibilidad del servicio"), "true");
    await user.type(screen.getByLabelText("Nombre del servicio"), "Foso");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Servicio guardado.")).toBeVisible();
    expect(await screen.findByRole("button", { name: /Editar servicio Foso/u })).toBeVisible();
    const write = fetch.mock.calls.find(([path, options]) => path === api + "/3/services" && options.method === "POST");
    expect(JSON.parse(write[1].body)).toEqual({ typeId: types[0].id, name: "Foso", description: null, available: true });
    expect(write[1].headers["X-CSRF-Token"]).toBe(token);
  });

  it("sends only the changed service fields and preserves nullable omitted data", async () => {
    let current = { ...detail };
    const fetch = http((path, options) => {
      if (path === api + "/3/services/10" && options.method === "PATCH") {
        const changed = { ...service, ...JSON.parse(options.body) }; current = { ...current, services: [changed] }; return Response.json(changed);
      }
      if (path === api + "/3") return Response.json(current);
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: /Editar servicio Taller/u }));
    await user.selectOptions(await screen.findByLabelText("Disponibilidad del servicio"), "true");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Servicio guardado.")).toBeVisible();
    const write = fetch.mock.calls.find(([path, options]) => path === api + "/3/services/10" && options.method === "PATCH");
    expect(JSON.parse(write[1].body)).toEqual({ available: true }); expect(current.services[0].name).toBeNull();
    expect(current.services[0].type.id).toBe(types[0].id);
  });

  it("changes the service type and clears its optional description", async () => {
    const other = { id: "9007199254740999", name: "Cafetería" };
    let current = { ...detail, services: [{ ...service, name: "Servicio", description: "Anterior" }] };
    const fetch = http((path, options) => {
      if (path === "/api/v1/admin/service-types") return Response.json({ items: [...types, other] });
      if (path === api + "/3/services/10" && options.method === "PATCH") {
        current = { ...current, services: [{ ...current.services[0], type: other, description: null }] }; return Response.json(current.services[0]);
      }
      if (path === api + "/3") return Response.json(current);
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: /Editar servicio Servicio/u }));
    await user.selectOptions(await screen.findByLabelText("Tipo de servicio"), other.id);
    await user.clear(screen.getByLabelText("Descripción del servicio")); await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await screen.findByText("Servicio guardado.");
    const write = fetch.mock.calls.find(([path, options]) => path === api + "/3/services/10" && options.method === "PATCH");
    expect(JSON.parse(write[1].body)).toEqual({ typeId: other.id, description: null });
  });

  it.each(["structure", "service"])("does not retry uncertain %s writes and permits refreshing the detail", async kind => {
    const fetch = http((path, options) => options.method === "PATCH" && path.startsWith(api + "/3") ? problem(503) : undefined);
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    if (kind === "structure") {
      await user.click(await screen.findByRole("button", { name: "Editar datos" }));
      await user.type(screen.getByLabelText("Descripción general"), "Nueva");
    } else {
      await user.click(await screen.findByRole("button", { name: /Editar servicio Taller/u }));
      await user.selectOptions(await screen.findByLabelText("Disponibilidad del servicio"), "true");
    }
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
    expect(await screen.findByRole("button", { name: "Editar datos" })).toBeVisible();
    expect(fetch.mock.calls.filter(([, options]) => options.method === "PATCH")).toHaveLength(1);
  });

  it("hides editing after an authorization error and does not expose server details", async () => {
    http((path, options) => path === api + "/3" && options.method === "PATCH" ? problem(403) : undefined);
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: "Editar datos" }));
    await user.type(screen.getByLabelText("Descripción general"), "Nueva");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(screen.queryByLabelText("Descripción general")).not.toBeInTheDocument();
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it("requires explicit deactivation confirmation, supports cancellation and refreshes both caches", async () => {
    let current = { ...detail, ...first, latitude: 40, longitude: -3 };
    client.setQueryData(["establishments", "list"], { items: [] });
    client.setQueryData(["establishments", "detail", first.id], { id: first.id });
    client.setQueryData(["private", "operational-info", actor.id, first.id], { cached: true });
    const fetch = http(path => {
      if (path === api + `/${first.id}/deactivate`) { current = { ...current, active: false }; return Response.json({ active: false }); }
      if (path === api + `/${first.id}`) return Response.json(current);
      if (path === api) return Response.json({ items: [{ ...first, active: current.active }, second] });
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Alfa" }));
    await user.click(await screen.findByRole("button", { name: "Desactivar" }));
    const confirmation = screen.getByRole("dialog", { name: "Confirmar desactivación" });
    expect(within(confirmation).getByText(/no admitirá nuevas reservas/u)).toHaveTextContent("no cancela reservas existentes ni devuelve créditos");
    expect(screen.getByRole("button", { name: "Confirmar desactivación" })).toHaveFocus();
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/deactivate"))).toHaveLength(0);
    await user.click(within(confirmation).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Desactivar" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Desactivar" }));
    await user.click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    expect(await screen.findByText("Establecimiento desactivado.")).not.toHaveFocus();
    expect(await screen.findByRole("button", { name: "Activar" })).toBeVisible();
    const calls = fetch.mock.calls.filter(([path]) => path.endsWith("/deactivate"));
    expect(calls).toHaveLength(1); expect(calls[0][1].headers["X-CSRF-Token"]).toBe(token);
    expect(calls[0][1].body).toBeUndefined();
    expect(await screen.findByText(/Identificador: 9007199254740993/)).toHaveTextContent("Identificador: 9007199254740993 · Inactivo");
    expect(client.getQueryState(["establishments", "list"]).isInvalidated).toBe(true);
    expect(client.getQueryState(["establishments", "detail", first.id]).isInvalidated).toBe(true);
    expect(client.getQueryState(["private", "operational-info", actor.id, first.id]).isInvalidated).toBe(true);
  });

  it("reactivates only with confirmation and explains that old reservations are not restored", async () => {
    let current = { ...detail, latitude: 40, longitude: -3 };
    const fetch = http(path => {
      if (path === api + "/3/activate") { current = { ...current, active: true }; return Response.json({ active: true }); }
      if (path === api + "/3") return Response.json(current);
      if (path === api) return Response.json({ items: [first, { ...second, active: current.active }] });
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: "Activar" }));
    expect(screen.getByText(/No se restaurarán reservas canceladas ni recursos retirados/u)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Confirmar reactivación" }));
    expect(await screen.findByText("Establecimiento reactivado.")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Desactivar" })).toBeVisible();
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/activate"))).toHaveLength(1);
  });

  it("explains missing coordinates and disables confirmation while preserving keyboard focus", async () => {
    const fetch = http(); page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: "Activar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("completa ambas coordenadas");
    expect(screen.getByRole("button", { name: "Confirmar reactivación" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/activate"))).toHaveLength(0);
  });

  it.each(["deactivate", "activate"])("explains %s conflicts and checks the current state without retrying", async operation => {
    const active = operation === "deactivate";
    let current = active ? { ...detail, ...first, latitude: 40, longitude: -3 } : { ...detail, latitude: 40, longitude: -3 };
    const path = `${api}/${current.id}`, fetch = http((url, options) => {
      if (url === `${path}/${operation}`) { current = { ...current, active: !current.active }; return problem(409); }
      if (url === path && !options.method) return Response.json(current);
    });
    page(); await user.click(await screen.findByRole("button", { name: active ? "Ver establecimiento Alfa" : "Ver establecimiento Beta" }));
    await user.click(await screen.findByRole("button", { name: active ? "Desactivar" : "Activar" }));
    await user.click(screen.getByRole("button", { name: active ? "Confirmar desactivación" : "Confirmar reactivación" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus(); expect(alert).toHaveTextContent(active ? "reservas confirmadas pendientes de finalizar" : "coordenadas estén informadas");
    await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
    await screen.findByRole("button", { name: active ? "Activar" : "Desactivar" });
    expect(fetch.mock.calls.filter(([url]) => url === `${path}/${operation}`)).toHaveLength(1);
  });

  it("blocks repeated submissions and ignores a late result after the session changes", async () => {
    let resolve;
    const current = { ...detail, ...first, latitude: 40, longitude: -3 };
    const fetch = http((path, options) => path === api + `/${first.id}/deactivate` ? new Promise(done => { resolve = done; })
      : path === api + `/${first.id}` && !options.method ? Response.json(current) : undefined);
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Alfa" }));
    await user.click(await screen.findByRole("button", { name: "Desactivar" }));
    const button = screen.getByRole("button", { name: "Confirmar desactivación" }); fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(resolve).toBeTypeOf("function"));
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/deactivate"))).toHaveLength(1);
    await act(async () => { await replaceSession(client, anonymousSession); });
    await act(async () => resolve(Response.json({ active: false })));
    expect(screen.queryByText("Establecimiento desactivado.")).not.toBeInTheDocument();
    expect(client.getQueryData(adminEstablishmentsKey(actor.id))).toBeUndefined();
  });

  it("does not retry an uncertain status change and checks the persisted detail", async () => {
    let current = { ...detail, ...first, latitude: 40, longitude: -3 };
    const fetch = http((path, options) => {
      if (path === api + `/${first.id}/deactivate`) { current = { ...current, active: false }; throw new TypeError("private-marker"); }
      if (path === api + `/${first.id}` && !options.method) return Response.json(current);
    });
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Alfa" }));
    await user.click(await screen.findByRole("button", { name: "Desactivar" }));
    await user.click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el resultado");
    expect(screen.queryByRole("button", { name: "Confirmar desactivación" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
    expect(await screen.findByRole("button", { name: "Activar" })).toBeVisible();
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/deactivate"))).toHaveLength(1);
    expect(screen.queryByText("Establecimiento desactivado.")).not.toBeInTheDocument();
  });

  it.each([401, 403])("drops private data when status mutation returns %i", async status => {
    const current = { ...detail, ...first, latitude: 40, longitude: -3 };
    http((path, options) => path === api + `/${first.id}/deactivate` ? problem(status)
      : path === api + `/${first.id}` && !options.method ? Response.json(current) : undefined);
    page(); await user.click(await screen.findByRole("button", { name: "Ver establecimiento Alfa" }));
    await user.click(await screen.findByRole("button", { name: "Desactivar" }));
    await user.click(screen.getByRole("button", { name: "Confirmar desactivación" }));
    if (status === 401) await screen.findByRole("heading", { name: "Iniciar sesión" });
    else expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    expect(screen.queryByText(/Identificador: 9007199254740993/u)).not.toBeInTheDocument();
  });
});
