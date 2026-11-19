import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, Link } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { makeEstablishmentDetail } from "../../../../tests/fixtures/establishment.js";

const detail = makeEstablishmentDetail();
const detailUrl = `/establecimientos/${detail.id}`;
let client;

beforeEach(() => {
  window.history.replaceState(null, "", detailUrl);
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  // This feature suite uses a known anonymous header; shared-session HTTP is tested separately.
  client.setQueryData(["auth", "session"], { authenticated: false, user: null });
});
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });

function renderPage({ navigation = false } = {}) {
  return render(<QueryClientProvider client={client}><BrowserRouter>
    {navigation && <Link to="/establecimientos/2">Otra ficha de prueba</Link>}<App />
  </BrowserRouter></QueryClientProvider>);
}
function respond(value = detail) {
  const mock = vi.fn().mockImplementation(async url => Response.json(url.endsWith("/images") ? { items: [] } : value)); vi.stubGlobal("fetch", mock); return mock;
}
function problem(status) {
  return Response.json({ type: "about:blank", title: "private-marker", status, detail: "SELECT private-marker" },
    { status, headers: { "Content-Type": "application/problem+json" } });
}

describe("IF-03 with controlled HTTP responses", () => {
  it("shows a named loading state without invented information", async () => {
    let resolve;
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => new Promise(done => { resolve = done; })));
    renderPage();
    expect(await screen.findByText("Cargando establecimiento…")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Ficha del establecimiento" })).toBeVisible();
    expect(screen.queryByText("Disponible")).not.toBeInTheDocument();
    resolve(Response.json(detail));
    expect(await screen.findByRole("heading", { level: 1, name: detail.tradeName })).toBeVisible();
  });

  it("presents all public information and ordered services including unavailable and unnamed ones", async () => {
    respond(); renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: detail.tradeName })).toBeVisible();
    expect(screen.getByText(detail.description)).toBeVisible();
    const visit = screen.getByRole("region", { name: "Planea tu visita" });
    expect(within(visit).getByText(detail.address)).toBeVisible();
    expect(within(visit).getByText(detail.openingHours)).toBeVisible();
    expect(within(visit).getByText(detail.contactPhone)).toBeVisible();
    expect(within(visit).getByText(detail.contactEmail)).toBeVisible();
    expect(within(visit).getByText(detail.operationalNotices)).toBeVisible();
    expect(within(visit).getByText(`Coordenadas: ${detail.latitude}, ${detail.longitude}`)).toBeVisible();
    const services = screen.getByRole("list", { name: "Servicios del establecimiento" });
    expect(within(services).getAllByRole("heading").map(h => h.textContent)).toEqual(["Barra de prueba", "Cafetería"]);
    expect(within(services).getByText("Servicio de prueba")).toBeVisible();
    expect(within(services).getByText("Disponible")).toBeVisible();
    expect(within(services).getByText("No disponible")).toBeVisible();
    expect(detail.services[1].name).toBeNull();
    expect(screen.getByRole("link", { name: "Consultar aparcamiento" })).toHaveAttribute("href", `/aparcamiento?establecimiento=${detail.id}`);
    expect(within(screen.getByRole("main")).queryByRole("link", { name: /mapa|agenda/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("omits optional empty sections while keeping location and contextual empty services", async () => {
    respond(makeEstablishmentDetail({ description: null, openingHours: null, contactPhone: null,
      contactEmail: null, operationalNotices: null, services: [] })); renderPage();
    await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    expect(screen.queryByRole("heading", { name: "Sobre el establecimiento" })).not.toBeInTheDocument();
    for (const name of ["Horario", "Contacto", "Avisos del establecimiento"]) {
      expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument();
    }
    expect(screen.getByText("No hay servicios informados para este establecimiento.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText(/null|undefined/)).not.toBeInTheDocument();
  });

  it("can show email alone without an empty phone label", async () => {
    respond(makeEstablishmentDetail({ contactPhone: null })); renderPage();
    await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    expect(screen.getByText(detail.contactEmail)).toBeVisible();
    expect(screen.queryByText("Teléfono")).not.toBeInTheDocument();
  });

  it("renders public text safely instead of interpreting HTML", async () => {
    const text = "<script>private-marker</script>";
    respond(makeEstablishmentDetail({ description: text })); renderPage();
    expect(await screen.findByText(text)).toBeVisible();
    expect(document.querySelector("script")).toBeNull();
  });

  it.each(["inexistente", "inactivo"])("uses the same safe 404 state for %s", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(problem(404))); renderPage();
    expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("private-marker");
    expect(screen.getByRole("link", { name: /Volver a establecimientos/ })).toHaveAttribute("href", "/establecimientos");
    // Both are controlled 404 responses; this does not prepare inactive PostgreSQL rows.
  });

  it("treats a 400 identifier as a terminal input state without losing URL precision", async () => {
    window.history.replaceState(null, "", "/establecimientos/9223372036854775808");
    const mock = vi.fn().mockResolvedValue(problem(400)); vi.stubGlobal("fetch", mock); renderPage();
    expect(await screen.findByRole("heading", { name: "Dirección de establecimiento no válida" })).toBeVisible();
    expect(mock).toHaveBeenCalledWith("/api/v1/establishments/9223372036854775808", expect.any(Object));
    expect(within(screen.getByRole("main")).queryByRole("button")).not.toBeInTheDocument();
  });

  it.each(["http", "network", "structure"])("shows a retryable safe failure for %s", async kind => {
    const mock = vi.fn();
    if (kind === "network") mock.mockRejectedValue(new TypeError("private-marker"));
    else mock.mockResolvedValue(kind === "http" ? problem(500) : Response.json({ items: [] }));
    vi.stubGlobal("fetch", mock); renderPage();
    expect(await screen.findByRole("heading", { name: "No se ha podido cargar la ficha" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled();
    expect(document.body).not.toHaveTextContent("private-marker"); expect(mock).toHaveBeenCalledTimes(1);
  });

  it("manually retries once, disables repeat activation and replaces the error on success", async () => {
    let resolve;
    const mock = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockImplementation(async () => Response.json({ items: [] }));
    vi.stubGlobal("fetch", mock); renderPage();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(screen.getByRole("button", { name: "Reintentando…" })).toBeDisabled();
    resolve(Response.json(detail));
    expect(await screen.findByRole("heading", { level: 1, name: detail.tradeName })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mock.mock.calls.filter(([url]) => url === `/api/v1/establishments/${detail.id}`)).toHaveLength(2);
  });

  it("cancels a pending request on unmount", async () => {
    let signal;
    vi.stubGlobal("fetch", vi.fn().mockImplementation((_url, options) => {
      signal = options.signal; return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    }));
    const { unmount } = renderPage(); expect(signal.aborted).toBe(false); unmount();
    expect(signal.aborted).toBe(true);
    await waitFor(() => expect(client.getQueryState(["establishments", "detail", detail.id]).fetchStatus).toBe("idle"));
  });

  it("changes identifiers, aborts the previous query and never shows a late result under the new URL", async () => {
    let resolveFirst, firstSignal;
    const other = makeEstablishmentDetail({ id: "2", tradeName: "Otro local" });
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url, { signal }) => {
      if (url.endsWith(`/${detail.id}`)) {
        firstSignal = signal; return new Promise(resolve => { resolveFirst = resolve; });
      }
      return Promise.resolve(Response.json(other));
    }));
    renderPage({ navigation: true });
    await userEvent.setup().click(screen.getByRole("link", { name: "Otra ficha de prueba" }));
    expect(firstSignal.aborted).toBe(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Otro local" })).toBeVisible();
    await act(async () => { resolveFirst(Response.json(detail)); });
    expect(screen.queryByRole("heading", { name: detail.tradeName })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/establecimientos/2");
  });

  it("clears previous content while another identifier is loading", async () => {
    let resolve;
    const mock = respond(); renderPage({ navigation: true });
    await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    mock.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    await userEvent.setup().click(screen.getByRole("link", { name: "Otra ficha de prueba" }));
    expect(screen.queryByRole("heading", { name: detail.tradeName })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando establecimiento");
    resolve(Response.json(makeEstablishmentDetail({ id: "2", tradeName: "Otro local" })));
    expect(await screen.findByRole("heading", { name: "Otro local", level: 1 })).toBeVisible();
  });

  it("keeps prior data only for technical background failures", async () => {
    const mock = respond(); renderPage(); await screen.findByRole("heading", { name: detail.tradeName, level: 1 });
    mock.mockResolvedValue(problem(500));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "detail", detail.id] }); });
    expect(await screen.findByRole("alert")).toHaveTextContent("La información anterior puede haber cambiado");
    expect(screen.getByRole("heading", { name: detail.tradeName, level: 1 })).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("hides cached data when a subsequent request confirms a 404", async () => {
    const mock = respond(); renderPage(); await screen.findByRole("heading", { name: detail.tradeName, level: 1 });
    mock.mockResolvedValue(problem(404));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "detail", detail.id] }); });
    expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
    expect(screen.queryByText(detail.description)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: detail.tradeName })).not.toBeInTheDocument();
  });

  it("returns to the list using an intercepted Link", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async url => Response.json(url === "/api/v1/establishments"
      ? { items: [detail] } : detail)));
    renderPage(); await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    let click; document.addEventListener("click", event => { click = event; }, { once: true });
    await userEvent.setup().click(screen.getByRole("link", { name: /Volver a establecimientos/ }));
    expect(click.defaultPrevented).toBe(true); expect(window.location.pathname).toBe("/establecimientos");
    expect(await screen.findByRole("list", { name: "Establecimientos" })).toBeVisible();
  });

  it("retains public landmarks, active navigation and a keyboard-accessible skip link", async () => {
    respond(); renderPage(); await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    expect(screen.getAllByRole("main")).toHaveLength(1);
    const nav = screen.getByRole("navigation", { name: "Navegación principal" });
    expect(within(nav).getByRole("link", { name: "Establecimientos" })).toHaveAttribute("aria-current", "page");
    const skip = screen.getByRole("link", { name: "Saltar al contenido" });
    expect(skip).toHaveAttribute("href", "#contenido"); await userEvent.setup().tab(); expect(skip).toHaveFocus();
  });
});
