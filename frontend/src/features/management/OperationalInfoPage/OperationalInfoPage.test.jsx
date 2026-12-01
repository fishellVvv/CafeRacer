import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createBrowserRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
import { anonymousSession, replaceSession } from "../../auth/session.js";
import { operationalKey } from "../operational.js";

const actor = { id: "8", name: "Gestor", administrativeRole: "establishment_manager", managedEstablishmentId: "7" };
const session = { authenticated: true, user: actor }, token = "a".repeat(43);
const route = "/gestion/establecimientos/7/informacion", base = "/api/v1/establishments/7";
const service = { id: "9007199254740993", type: { id: "2", name: "Cafetería" }, name: "Barra", description: "Servicio de café", available: true };
const info = { tradeName: "Local", openingHours: "Lunes", contactPhone: "+34 900 000 000", contactEmail: "cafe@example.test", operationalNotices: null,
  services: [service, { id: "4", type: { id: "3", name: "Taller" }, name: null, description: null, available: false }] };
const problem = status => Response.json({ status, detail: "private-marker SELECT" }, { status, headers: { "Content-Type": "application/problem+json" } });
let client, user, router;
beforeEach(() => { client = new QueryClient(); user = userEvent.setup(); window.history.replaceState(null, "", route); });
afterEach(() => { router?.dispose(); client.clear(); window.history.replaceState(null, "", "/"); vi.unstubAllGlobals(); });
const page = () => { router?.dispose(); router = createBrowserRouter(createRoutesFromElements(routeElements())); return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); };
function http(handler, currentSession = () => Response.json(session)) {
  const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return currentSession();
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const response = await handler?.(path, options);
    if (response) return response;
    if (path === base + "/operational-info") return Response.json(info);
    if (path.endsWith("/images")) return Response.json({ items: [] });
    if (path === "/api/v1/establishments") return Response.json({ items: [] });
    return problem(500);
  });
  vi.stubGlobal("fetch", fetch); return fetch;
}

describe("IF-19 operational information", () => {
  it("checks session and reads all services without exposing structural editing", async () => {
    const fetch = http(); page();
    expect(await screen.findByText(/Horario original no interpretable/)).toHaveTextContent("Lunes");
    const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
    expect(nav.getByRole("link", { current: "page" })).toHaveTextContent("Información");
    expect(nav.getAllByRole("link").map(link => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Resumen", "/gestion/establecimientos/7"],
      ["Información", route], ["Eventos", "/gestion/establecimientos/7/eventos"],
      ["Salidas", "/gestion/establecimientos/7/salidas"], ["Rutas", "/gestion/establecimientos/7/rutas"],
      ["Aparcamiento", "/gestion/establecimientos/7/aparcamiento"], ["Reservas y participantes", "/gestion/establecimientos/7/reservas"],
      ["Créditos promocionales", "/gestion/establecimientos/7/creditos"],
    ]);
    const region = screen.getByRole("region", { name: "Servicios del establecimiento" });
    expect(within(region).queryByText("Servicio de café")).not.toBeInTheDocument();
    expect(within(region).getByText("Barra")).toBeVisible();
    expect(within(region).getAllByText("Taller")).toHaveLength(2);
    expect(within(region).getByRole("checkbox", { name: "Disponible: Barra" })).toBeChecked();
    expect(within(region).getByRole("checkbox", { name: "Disponible: Taller" })).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Editar galería" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar galería" });
    expect(dialog).toHaveTextContent("No hay imágenes asociadas.");
    await user.click(within(dialog).getByRole("button", { name: /cerrar/iu }));
    expect(screen.queryByRole("dialog", { name: "Editar galería" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Nombre comercial")).not.toBeInTheDocument();
    expect(fetch.mock.calls.some(([path]) => path === base + "/operational-info")).toBe(true);
  });

  it("enables saving only when changed fields are valid", async () => {
    http(); page();
    const email = await screen.findByLabelText("Correo electrónico");
    const save = screen.getByRole("button", { name: "Guardar" });
    expect(save).toBeDisabled();
    await user.clear(email); await user.type(email, "invalido");
    expect(save).toBeDisabled();
    await user.clear(email); await user.type(email, "otro@example.test");
    expect(save).toBeEnabled();
    await user.clear(email); await user.type(email, "cafe@example.test");
    expect(save).toBeDisabled();
  });

  it("saves structured overnight hours without losing unrecognised existing text", async () => {
    const expected = "Lunes\nViernes: 08:00–01:00.";
    const fetch = http((path, options) => options.method === "PATCH" && path === base + "/operational-info"
      ? Response.json({ ...info, openingHours: expected }) : undefined);
    page(); await screen.findByLabelText("Horarios");
    await user.click(screen.getByRole("button", { name: "Añadir horario" }));
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Viernes" }));
    await user.type(screen.getByLabelText("Apertura"), "08:00");
    await user.type(screen.getByLabelText("Cierre"), "01:00");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Cambios guardados.")).toBeVisible();
    const call = fetch.mock.calls.find(([path, options]) => path === base + "/operational-info" && options.method === "PATCH");
    expect(JSON.parse(call[1].body)).toEqual({ openingHours: expected });
  });

  it("sends only edited fields, clears nullable values and obtains CSRF before PATCH", async () => {
    const fetch = http((path, options) => options.method === "PATCH" && path === base + "/operational-info"
      ? Response.json({ ...info, contactPhone: "+34 611 111 111", contactEmail: null }) : undefined);
    page(); const phone = await screen.findByLabelText("Teléfono");
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    await user.clear(phone); await user.type(phone, "+34 611 111 111"); await user.clear(screen.getByLabelText("Correo electrónico"));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Cambios guardados.")).toBeVisible();
    const call = fetch.mock.calls.find(([path, options]) => path === base + "/operational-info" && options.method === "PATCH");
    expect(JSON.parse(call[1].body)).toEqual({ contactPhone: "+34 611 111 111", contactEmail: null });
    expect(call[1].headers["X-CSRF-Token"]).toBe(token); expect(call[1].credentials).toBe("same-origin");
    expect(client.getQueryData(operationalKey(actor.id, "7")).contactEmail).toBeNull();
  });

  it("changes only availability and reflects the returned service", async () => {
    const fetch = http((path, options) => options.method === "PATCH" && path === base + `/services/${service.id}/availability`
      ? Response.json({ ...service, available: false }) : undefined);
    page(); const notices = await screen.findByLabelText("Avisos operativos"); await user.type(notices, "Cambio pendiente");
    await user.click(await screen.findByRole("checkbox", { name: "Disponible: Barra" }));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Disponible: Barra" })).not.toBeChecked());
    expect(await screen.findByRole("status")).toHaveTextContent("Cambios guardados.");
    const call = fetch.mock.calls.find(([path]) => path.endsWith("/availability"));
    expect(JSON.parse(call[1].body)).toEqual({ available: false }); expect(call[1].headers["X-CSRF-Token"]).toBe(token);
    expect(screen.getByLabelText("Avisos operativos")).toHaveValue("Cambio pendiente");
  });

  it("reports a rejected availability change without changing its checkbox", async () => {
    http((path, options) => options.method === "PATCH" && path.endsWith("/availability") ? problem(422) : undefined);
    page();
    const checkbox = await screen.findByRole("checkbox", { name: "Disponible: Barra" });
    await user.click(checkbox);
    expect(await screen.findByRole("alert")).toHaveTextContent("Los datos no son válidos");
    expect(checkbox).toBeChecked();
  });

  it.each([{ administrativeRole: null, managedEstablishmentId: null }, { managedEstablishmentId: "5" }, { managedEstablishmentId: null }])(
    "does not request private data for an unauthorized actor %j", async change => {
      const fetch = http(undefined, () => Response.json({ authenticated: true, user: { ...actor, ...change } }));
      page(); expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
      expect(fetch.mock.calls.some(([path]) => path === base + "/operational-info")).toBe(false);
    });

  it("allows administrators and redirects anonymous visitors with a safe return path", async () => {
    http(undefined, () => Response.json({ authenticated: true, user: { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null } }));
    const rendered = page(); expect(await screen.findByLabelText("Horarios")).toBeVisible();
    const nav = within(screen.getByRole("navigation", { name: "Gestión del establecimiento" }));
    expect(nav.getAllByRole("link")).toHaveLength(8);
    expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", route);
    expect(nav.getByRole("link", { name: "Créditos promocionales" })).toHaveAttribute("href", "/gestion/establecimientos/7/creditos");
    rendered.unmount(); client.clear();
    window.history.replaceState(null, "", route); http(undefined, () => Response.json(anonymousSession)); page();
    await screen.findByRole("heading", { name: "Iniciar sesión" });
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe(route);
  });

  it("handles missing resources and retry without exposing server details", async () => {
    let failing = true;
    http(path => path === base + "/operational-info" && failing ? problem(404) : undefined);
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha encontrado el establecimiento");
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    failing = false; await user.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(screen.getByText(/Horario original no interpretable/)).toHaveTextContent("Lunes"));
  });

  it("does not retry uncertain writes and offers a fresh read", async () => {
    const fetch = http((path, options) => options.method === "PATCH" && path === base + "/operational-info" ? problem(503) : undefined);
    page(); const notices = await screen.findByLabelText("Avisos operativos"); await user.type(notices, "Cambio pendiente");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el cambio");
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Consultar estado actual" }));
    await waitFor(() => expect(screen.getByLabelText("Avisos operativos")).toHaveValue(""));
    expect(fetch.mock.calls.filter(([, options]) => options.method === "PATCH")).toHaveLength(1);
  });

  it("rejects extra private response fields and clears data after a session change", async () => {
    let unsafe = true;
    http(path => path === base + "/operational-info" && unsafe ? Response.json({ ...info, balance: "private-marker" }) : undefined);
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar");
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
    unsafe = false; await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText(/Horario original no interpretable/)).toHaveTextContent("Lunes");
    await act(async () => { await replaceSession(client, anonymousSession); });
    await waitFor(() => expect(screen.queryByLabelText("Horarios")).not.toBeInTheDocument());
    expect(client.getQueryData(operationalKey(actor.id, "7"))).toBeUndefined();
  });

  it.each([401, 403])("hides private information after an API %i", async status => {
    http(path => path === base + "/operational-info" ? problem(status) : undefined);
    page();
    await waitFor(() => expect(screen.queryByLabelText("Horarios")).not.toBeInTheDocument());
    if (status === 403) expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
    else await screen.findByRole("heading", { name: "Iniciar sesión" });
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument();
  });

  it("does not show the previous establishment during a context change", async () => {
    let resolve;
    http(path => path === "/api/v1/establishments/9/operational-info" ? new Promise(done => { resolve = done; }) : undefined,
      () => Response.json({ authenticated: true, user: { ...actor, administrativeRole: "general_administrator", managedEstablishmentId: null } }));
    page(); expect(await screen.findByText(/Horario original no interpretable/)).toHaveTextContent("Lunes");
    await act(async () => { window.history.pushState(null, "", "/gestion/establecimientos/9/informacion"); window.dispatchEvent(new PopStateEvent("popstate")); });
    await waitFor(() => expect(resolve).toBeTypeOf("function"));
    expect(screen.queryByLabelText("Horarios")).not.toBeInTheDocument();
    await act(async () => resolve(Response.json({ ...info, openingHours: "Sábado" })));
    expect(await screen.findByText(/Horario original no interpretable/)).toHaveTextContent("Sábado");
  });
});
