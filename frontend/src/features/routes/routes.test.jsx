import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../app/App/App.jsx";

const first = { id: "9007199254740993", name: "Sierra", shortDescription: "Por la sierra",
  geographicArea: "Madrid", approximateDistanceKm: 25.5, estimatedDurationMinutes: 90,
  difficulty: "medium", routeType: "circular", offroadPercentage: 0, hasGpx: true };
const second = { ...first, id: "2", name: "Costa", shortDescription: null, geographicArea: null,
  approximateDistanceKm: null, estimatedDurationMinutes: null, offroadPercentage: null, hasGpx: false };
const detail = { ...first, fullDescription: "Descripción del recorrido", points: [
  { id: "9007199254740994", sortOrder: 5, role: "departure", name: "Inicio", latitude: 40.4, longitude: -3.7, establishmentId: "12" },
  { id: "9007199254740995", sortOrder: 10, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null },
] };
let client;
function page(path = "/rutas") {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["auth", "session"], { authenticated: false, user: null });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></QueryClientProvider>);
}
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });

describe("IF-04/IF-05 public routes", () => {
  it("shows loading, API order, optional facts, BIGINT links and empty image placeholders", async () => {
    let resolve;
    const fetch = vi.fn(url => url.endsWith("/images") ? Promise.resolve(Response.json({ items: [] })) : new Promise(done => { resolve = done; }));
    vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByText("Cargando rutas…")).toBeVisible();
    expect(screen.getByRole("main").querySelector('[aria-busy="true"]')).toBeInTheDocument();
    resolve(Response.json({ items: [first, second] }));
    const list = await screen.findByRole("list", { name: "Rutas publicadas" });
    expect(within(list).getAllByRole("heading").map(h => h.textContent)).toEqual(["Sierra", "Costa"]);
    expect(within(list).getByText("25,5 km")).toBeVisible();
    expect(within(list).getByText("1 h 30 min")).toBeVisible();
    expect(within(list).queryByText("0 %")).not.toBeInTheDocument();
    expect(screen.queryByText("2 rutas")).not.toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Ver ruta: Sierra" })).toHaveAttribute("href", "/rutas/9007199254740993");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/routes");
  });

  it("navigates between list and detail and presents ordered points and the GPX action", async () => {
    const fetch = vi.fn(async url => Response.json(url.endsWith("/images") ? { items: [] } : url === "/api/v1/routes" ? { items: [first] } : detail));
    vi.stubGlobal("fetch", fetch); page();
    await userEvent.setup().click(await screen.findByRole("link", { name: "Ver ruta: Sierra" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sierra" })).toBeVisible();
    expect(screen.getByText("Descripción del recorrido")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Datos de la ruta" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Sigue esta ruta" })).toBeVisible();
    const mapUrl = new URL(screen.getByRole("link", { name: /Abrir en Google Maps/ }).href);
    expect(mapUrl.searchParams.get("origin")).toBe("40.4,-3.7");
    expect(mapUrl.searchParams.get("destination")).toBe("41,-4");
    expect(document.querySelector("iframe")).toBeNull();
    const points = within(screen.getByRole("region", { name: "Puntos del recorrido" })).getByRole("list");
    expect(within(points).getAllByRole("listitem").map(item => item.textContent)).toEqual(["01SalidaInicio40.40000, -3.70000", "02Llegada41.00000, -4.00000"]);
    expect(screen.queryByRole("link", { name: "Ver establecimiento" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /descargar/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descargar GPX" })).toBeEnabled();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/routes", "/api/v1/routes/9007199254740993/images", "/api/v1/routes/9007199254740993"]);
    await userEvent.setup().click(screen.getByRole("link", { name: "Volver a rutas" }));
    expect(await screen.findByRole("heading", { name: "Rutas para disfrutar" })).toBeVisible();
  });

  it("shows a genuine empty catalogue and no invented content", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [] }))); page();
    expect(await screen.findByText("Todavía no hay rutas publicadas.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows nullable detail fields and empty points without inventing values", async () => {
    vi.stubGlobal("fetch", vi.fn(async url => Response.json(url.endsWith("/images") ? { items: [] } : { ...second, fullDescription: null, points: [] })));
    page("/rutas/2");
    expect(await screen.findByRole("heading", { name: "Costa" })).toBeVisible();
    expect(screen.getByText("No hay puntos disponibles.")).toBeVisible();
    expect(screen.getByText("No hay archivo GPX asociado.")).toBeVisible();
    expect(screen.queryByText("Distancia aproximada")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "El recorrido" })).toBeVisible();
  });

  it("distinguishes unavailable routes and hides backend error details", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ detail: "secret database details" },
      { status: 404, headers: { "Content-Type": "application/problem+json" } })));
    page("/rutas/3");
    expect(await screen.findByRole("heading", { name: "Ruta no disponible" })).toBeVisible();
    expect(document.body).not.toHaveTextContent("secret database details");
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("offers a retry on errors without exposing private response data", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("private-marker", { status: 500 }))
      .mockResolvedValueOnce(Response.json({ items: [first] })).mockResolvedValue(Response.json({ items: [] }));
    vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar el catálogo");
    expect(document.body).not.toHaveTextContent("private-marker");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "Sierra" })).toBeVisible();
  });

  it.each([
    { ...first, id: 12 }, { ...first, difficulty: "secret" }, { ...first, hasGpx: null },
    { ...first, approximateDistanceKm: -1 }, { ...first, estimatedDurationMinutes: 1.5 },
  ])("rejects invalid summary data", async item => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [item] }))); page();
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Sierra" })).not.toBeInTheDocument();
  });

  it("rejects mismatched identifiers and unordered or invalid points", async () => {
    for (const invalid of [
      { ...detail, id: "1" },
      { ...detail, points: [...detail.points].reverse() },
      { ...detail, points: [{ ...detail.points[0], latitude: 91 }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn(async () => Response.json(invalid)));
      const view = page("/rutas/9007199254740993");
      expect(await screen.findByRole("alert")).toBeVisible();
      expect(screen.queryByRole("heading", { name: "Sierra" })).not.toBeInTheDocument();
      view.unmount(); client.clear();
    }
  });

  it("discards extra internal fields instead of rendering them", async () => {
    vi.stubGlobal("fetch", vi.fn(async url => Response.json(url.endsWith("/images") ? { items: [] } : { ...detail, internal: "private-marker",
      points: detail.points.map(point => ({ ...point, storageLocator: "private-marker" })) })));
    page("/rutas/9007199254740993");
    expect(await screen.findByRole("heading", { name: "Sierra" })).toBeVisible();
    expect(document.body).not.toHaveTextContent("private-marker");
  });

  it("keeps the catalogue public when the independent session check fails", async () => {
    const fetch = vi.fn(async url => {
      if (url === "/api/v1/auth/session") throw new TypeError("offline");
      if (url.endsWith("/images")) return Response.json({ items: [] });
      return Response.json({ items: [first] });
    });
    vi.stubGlobal("fetch", fetch);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/rutas"]}><App /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole("heading", { name: "Sierra" })).toBeVisible();
    expect(fetch.mock.calls.map(([url]) => url)).toContain("/api/v1/routes");
  });

  it("rejects a successful non-JSON response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("private-marker", {
      status: 200, headers: { "Content-Type": "text/html" },
    })));
    page();
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(document.body).not.toHaveTextContent("private-marker");
  });
});
