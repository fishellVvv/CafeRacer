import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { makeEstablishmentDetail } from "../../../../tests/fixtures/establishment.js";

const first = { id: "9223372036854775807", tradeName: "Zeta ficticio", address: "Dirección de prueba Z",
  latitude: 40.416775, longitude: -3.70379, description: "Primera línea.\n\nSegunda línea completa.",
  services: ["Cafetería", "Taller", "Terraza", "Librería", "Aparcamiento", "Cafetería", "Encuentros"]
    .map((name, index) => ({ id: String(index + 1), type: { id: name === "Cafetería" ? "1" : String(index + 1), name },
      available: index !== 3 && index !== 5 })),
};
const second = { ...first, id: "1", tradeName: "Alfa ficticio", address: "Dirección de prueba A",
  description: null, services: [] };
let client;

beforeEach(() => {
  window.history.replaceState(null, "", "/establecimientos");
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  // This feature suite uses a known anonymous header; shared-session HTTP is tested separately.
  client.setQueryData(["auth", "session"], { authenticated: false, user: null });
});
afterEach(() => {
  client.clear();
  window.history.replaceState(null, "", "/");
});

function renderPage() {
  return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
}
function respond(items) {
  const mock = vi.fn().mockImplementation(async url => Response.json({ items: url.endsWith("/images") ? [] : items }));
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("IF-02 with controlled HTTP responses", () => {
  it("shows initial loading without claiming an empty result or count", async () => {
    let resolveRequest;
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => new Promise((resolve) => { resolveRequest = resolve; })));
    renderPage();
    expect(await screen.findByText("Cargando establecimientos…")).toBeVisible();
    expect(screen.queryByText("0 establecimientos")).not.toBeInTheDocument();
    expect(screen.queryByText("Todavía no hay establecimientos disponibles")).not.toBeInTheDocument();
    expect(screen.getByRole("main").querySelector('[aria-busy="true"]')).toBeInTheDocument();
    resolveRequest(Response.json({ items: [first] }));
    expect(await screen.findByRole("heading", { name: first.tradeName })).toBeVisible();
    expect(screen.queryByText("Cargando establecimientos…")).not.toBeInTheDocument();
    expect(screen.queryByText("1 establecimiento")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Dónde nos encontramos" })).getByRole("status"))
      .toHaveTextContent("1 establecimiento disponible");
  });

  it("renders backend order, original response fields and proximity with independent image queries", async () => {
    respond([first, second]); renderPage();
    const list = await screen.findByRole("list", { name: "Establecimientos" });
    const cards = within(list).getAllByRole("article");
    const [full, empty] = cards.map(card => within(card));
    expect(within(list).getAllByRole("heading").map((heading) => heading.textContent))
      .toEqual([first.tradeName, second.tradeName]);
    expect(full.getByText((_, node) => node.textContent === first.description)).toBeVisible();
    expect(full.queryByText(first.address)).not.toBeInTheDocument();
    const services = full.getByRole("list", { name: "Servicios del establecimiento" });
    expect(within(services).getAllByRole("listitem").map(tag => tag.textContent))
      .toEqual(["Cafetería", "Taller", "Terraza", "Librería · No disponible", "Aparcamiento", "Cafetería · No disponible", "Encuentros"]);
    expect(cards[1].querySelector("p")).not.toBeInTheDocument();
    expect(empty.queryByRole("list")).not.toBeInTheDocument();
    expect(within(list).getByRole("link", { name: `Ver establecimiento: ${first.tradeName}` }))
      .toHaveAttribute("href", `/establecimientos/${first.id}`);
    expect(within(list).getByRole("link", { name: `Ver establecimiento: ${second.tradeName}` }))
      .toHaveAttribute("href", `/establecimientos/${second.id}`);
    expect(screen.queryByText("2 establecimientos")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Dónde nos encontramos" })).getByRole("status"))
      .toHaveTextContent("2 establecimientos disponibles");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buscar cerca de mí" })).toBeEnabled();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/establishments", `/api/v1/establishments/${first.id}/images`, `/api/v1/establishments/${second.id}/images`,
    ]);
  });

  it("shows a contextual empty state only after a successful response", async () => {
    respond([]); renderPage();
    expect(await screen.findByRole("heading", { name: "Todavía no hay establecimientos disponibles" })).toBeVisible();
    expect(screen.queryByText("0 establecimientos")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Dónde nos encontramos" })).getByRole("status"))
      .toHaveTextContent("0 establecimientos disponibles");
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each(["network", "http", "problem", "structure"])("shows a safe error, distinct from empty: %s", async (kind) => {
    const response = kind === "http" ? new Response("private-marker", { status: 500 })
      : kind === "problem" ? Response.json({ type: "about:blank", title: "private-marker", status: 503,
        detail: "SELECT private-marker" }, { status: 503, headers: { "Content-Type": "application/problem+json" } })
        : Response.json({ unexpected: true });
    const mock = vi.fn();
    if (kind === "network") mock.mockRejectedValue(new TypeError("private-marker"));
    else mock.mockResolvedValue(response);
    vi.stubGlobal("fetch", mock); renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar el listado");
    expect(document.body).not.toHaveTextContent("private-marker");
    expect(screen.queryByText("Todavía no hay establecimientos disponibles")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled();
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("retries only on request, prevents duplicate retries and replaces the error on success", async () => {
    let resolveRetry;
    const mock = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveRetry = resolve; }));
    vi.stubGlobal("fetch", mock); renderPage();
    const retryButton = await screen.findByRole("button", { name: "Reintentar" });
    await userEvent.setup().click(retryButton);
    expect(screen.getByRole("button", { name: "Reintentando…" })).toBeDisabled();
    expect(mock).toHaveBeenCalledTimes(2);
    resolveRetry(Response.json({ items: [first] }));
    expect(await screen.findByRole("heading", { name: first.tradeName })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps a retry available when the second attempt also fails", async () => {
    const mock = vi.fn().mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", mock); renderPage();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled());
    expect(mock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("navigates to the exact BIGINT detail URL and back through cached history", async () => {
    const mock = vi.fn().mockImplementation(async url => Response.json(url.endsWith("/images") ? { items: [] } : url === "/api/v1/establishments"
      ? { items: [first] } : makeEstablishmentDetail({ ...first, services: [] })));
    vi.stubGlobal("fetch", mock); renderPage();
    const link = await screen.findByRole("link", { name: `Ver establecimiento: ${first.tradeName}` });
    let click;
    document.addEventListener("click", (event) => { click = event; }, { once: true });
    const originalDocument = document;
    await userEvent.setup().click(link);
    expect(click.defaultPrevented).toBe(true);
    expect(window.document).toBe(originalDocument);
    expect(window.location.pathname).toBe(`/establecimientos/${first.id}`);
    expect(await screen.findByRole("heading", { name: first.tradeName, level: 1 })).toBeVisible();
    expect(mock).toHaveBeenCalledTimes(3);
    await act(async () => { window.history.back(); });
    expect(await screen.findByRole("heading", { name: first.tradeName })).toBeVisible();
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("exposes landmarks, an active navigation link, a skip target and keyboard access", async () => {
    respond([first]); renderPage();
    expect(await screen.findByRole("heading", { name: first.tradeName })).toBeVisible();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    const skip = screen.getByRole("link", { name: "Saltar al contenido" });
    expect(skip).toHaveAttribute("href", "#contenido");
    expect(screen.getByRole("main")).toHaveAttribute("id", "contenido");
    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
    expect(within(screen.getByRole("navigation", { name: "Navegación principal" }))
      .getByRole("link", { name: "Establecimientos" })).toHaveAttribute("aria-current", "page");
    await userEvent.setup().tab();
    expect(skip).toHaveFocus();
  });

  it("cancels a pending fetch when the list unmounts", async () => {
    let signal;
    vi.stubGlobal("fetch", vi.fn().mockImplementation((_url, options) => {
      signal = options.signal;
      return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    }));
    const { unmount } = renderPage();
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
    await waitFor(() => expect(client.getQueryState(["establishments", "list"]).fetchStatus).toBe("idle"));
  });

  it("keeps previous public data and labels a failed background update", async () => {
    const mock = respond([first]); renderPage();
    await screen.findByRole("heading", { name: first.tradeName });
    mock.mockRejectedValue(new TypeError("offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "list"] }); });
    expect(await screen.findByRole("alert")).toHaveTextContent("El listado anterior puede haber cambiado");
    expect(screen.getByRole("heading", { name: first.tradeName })).toBeVisible();
    expect(screen.queryByText("0 establecimientos")).not.toBeInTheDocument();
  });
});
