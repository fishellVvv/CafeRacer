import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../../app/App/App.jsx";
import { makeEstablishmentDetail } from "../../../../../tests/fixtures/establishment.js";

const far = { id: "1", tradeName: "Local lejano", address: "Dirección lejana", latitude: 0, longitude: 20,
  description: null, services: [] };
const near = { ...far, id: "9223372036854775807", tradeName: "Local cercano", address: "Dirección cercana", longitude: 1 };
const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");
let client, user, locate, watch, geolocation;
beforeEach(() => {
  window.history.replaceState(null, "", "/establecimientos");
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["auth", "session"], { authenticated: false, user: null });
  user = userEvent.setup(); locate = vi.fn(); watch = vi.fn();
  geolocation = { getCurrentPosition: locate, watchPosition: watch };
  Object.defineProperty(navigator, "geolocation", { configurable: true, get: () => geolocation });
});
afterEach(() => {
  client.clear(); window.history.replaceState(null, "", "/");
  if (originalGeolocation) Object.defineProperty(navigator, "geolocation", originalGeolocation);
  else delete navigator.geolocation;
});
function page() { return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>); }
function http(items = [far, near]) {
  const fetch = vi.fn(async url => Response.json(url.endsWith("/images") ? { items: [] } : url === "/api/v1/establishments" ? { items } : makeEstablishmentDetail(near)));
  vi.stubGlobal("fetch", fetch); return fetch;
}
const search = () => screen.getByRole("button", { name: "Buscar cerca de mí" });
const proximity = () => screen.queryByRole("region", { name: "Encuentra el más cercano" });
const result = () => {
  const panel = proximity();
  return panel && within(panel).queryByRole("link", { name: /^Ver establecimiento: /u });
};
async function loaded() { await screen.findByRole("list", { name: "Establecimientos" }); }

describe("IF-02 / CU-02 / R05F06 / optional proximity with controlled location and HTTP", () => {
  it("requests one position only after an explicit action and leaves manual order and HTTP contract unchanged", async () => {
    const fetch = http(); page(); await loaded();
    expect(locate).not.toHaveBeenCalled(); expect(watch).not.toHaveBeenCalled();
    const announcement = within(proximity()).getByRole("status");
    expect(announcement).toBeEmptyDOMElement();
    await user.dblClick(search());
    expect(locate).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Buscando tu ubicación…" })).toBeDisabled();
    expect(announcement).toHaveTextContent("Buscando tu ubicación…");
    expect(result()).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Establecimientos" })).getAllByRole("link")).toHaveLength(2);
    expect(locate.mock.calls[0][2]).toEqual({ enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
    await act(async () => locate.mock.calls[0][0]({ coords: { latitude: 0, longitude: 0 } }));
    expect(search()).toBeEnabled();
    expect(result()).toHaveAttribute("href", `/establecimientos/${near.id}`);
    expect(result()).toHaveAccessibleName(`Ver establecimiento: ${near.tradeName}`);
    expect(result()).toHaveTextContent(/^Ver establecimiento$/u);
    expect(within(proximity()).getByText("Distancia aproximada: 111,2 km.")).toBeVisible();
    expect(announcement).toHaveTextContent("Establecimiento más cercano: Local cercano. Distancia aproximada: 111,2 km.");
    expect(within(proximity()).queryByText(near.address)).not.toBeInTheDocument();
    expect(proximity()).not.toHaveTextContent("No es una distancia por carretera");
    expect(within(screen.getByRole("list", { name: "Establecimientos" })).getAllByRole("heading").map(el => el.textContent))
      .toEqual([far.tradeName, near.tradeName]);
    expect(fetch).toHaveBeenCalledTimes(3); expect(fetch.mock.calls[0][0]).toBe("/api/v1/establishments");
    expect(fetch.mock.calls[0][1]).toMatchObject({ headers: { Accept: "application/json" } });
    expect(fetch.mock.calls[0][1].body).toBeUndefined();
  });

  it("keeps coordinates out of requests, storage, history and the public query cache, including repeated searches", async () => {
    const fetch = http(); page(); await loaded();
    const saved = client.getQueryData(["establishments", "list"]), url = window.location.href;
    const storage = vi.spyOn(Storage.prototype, "setItem"), push = vi.spyOn(history, "pushState"), replace = vi.spyOn(history, "replaceState");
    for (const latitude of [0.123456789, 0.987654321]) {
      await user.click(search());
      await act(async () => locate.mock.calls.at(-1)[0]({ coords: { latitude, longitude: 0.456789123 } }));
      expect(result()).toBeVisible();
    }
    expect(storage).not.toHaveBeenCalled(); expect(push).not.toHaveBeenCalled(); expect(replace).not.toHaveBeenCalled();
    expect(window.location.href).toBe(url); expect(watch).not.toHaveBeenCalled();
    expect(client.getQueryData(["establishments", "list"])).toBe(saved);
    const cache = JSON.stringify(client.getQueryCache().getAll().map(query => ({ key: query.queryKey, data: query.state.data })));
    expect(cache).not.toMatch(/0\.123456789|0\.987654321|0\.456789123/u); expect(fetch).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(fetch.mock.calls)).not.toMatch(/0\.123456789|0\.987654321|0\.456789123/u);
    await user.click(result());
    expect(window.location.pathname).toBe(`/establecimientos/${near.id}`); expect(window.location.search).toBe("");
    expect(await screen.findByRole("heading", { level: 1, name: near.tradeName })).toBeVisible();
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/establishments", `/api/v1/establishments/${far.id}/images`,
      `/api/v1/establishments/${near.id}/images`, `/api/v1/establishments/${near.id}`]);
  });

  it.each([[1, "No has autorizado"], [2, "ubicación utilizable"], [3, "Se ha agotado el tiempo"]])(
    "handles location error %i safely while retaining the manual catalogue", async (code, message) => {
      const fetch = http(); page(); await loaded(); await user.click(search());
      await act(async () => locate.mock.calls[0][1]({ code, message: "private location details" }));
      expect(screen.getByRole("alert")).toHaveTextContent(message); expect(document.body).not.toHaveTextContent("private location details");
      expect(result()).not.toBeInTheDocument(); expect(search()).toBeEnabled();
      expect(within(screen.getByRole("list", { name: "Establecimientos" })).getAllByRole("link")).toHaveLength(2);
      expect(fetch).toHaveBeenCalledTimes(3);
      await user.click(search());
      expect(locate).toHaveBeenCalledTimes(2);
      expect(within(proximity()).queryByRole("alert")).not.toBeInTheDocument();
    });

  it("supports browsers without geolocation and handles a synchronous browser failure without blocking manual links", async () => {
    http(); geolocation = undefined;
    page(); await loaded(); await user.click(search()); expect(screen.getByRole("alert")).toHaveTextContent("no está disponible");
    geolocation = { getCurrentPosition: () => { throw new Error("private failure"); } };
    await user.click(search()); expect(screen.getByRole("alert")).toHaveTextContent("ubicación utilizable");
    expect(result()).not.toBeInTheDocument(); expect(screen.getByRole("list", { name: "Establecimientos" })).toBeVisible();
  });

  it("rejects invalid position values and replaces an earlier result when the next request fails", async () => {
    http(); page(); await loaded(); await user.click(search());
    await act(async () => locate.mock.calls[0][0]({ coords: near })); expect(result()).toBeVisible();
    expect(within(proximity()).getByText("Distancia aproximada: menos de 100 m.")).toBeVisible();
    await user.click(search()); expect(result()).not.toBeInTheDocument();
    await act(async () => locate.mock.calls[1][0]({ coords: { latitude: NaN, longitude: 0 } }));
    expect(screen.getByRole("alert")).toHaveTextContent("ubicación utilizable"); expect(result()).not.toBeInTheDocument();
  });

  it("does not ask for location when loading, when the catalogue fails or when there are no active establishments", async () => {
    const pending = Promise.withResolvers(); vi.stubGlobal("fetch", vi.fn().mockReturnValue(pending.promise));
    page(); expect(search()).toBeDisabled(); expect(locate).not.toHaveBeenCalled();
    await act(async () => pending.resolve(Response.json({ items: [] })));
    await waitFor(() => expect(search()).toBeEnabled());
    await user.click(search()); expect(screen.getByText("No hay establecimientos activos disponibles para buscar por proximidad.")).toBeVisible();
    expect(locate).not.toHaveBeenCalled();
    vi.mocked(fetch).mockRejectedValue(new TypeError("Offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "list"] }); });
    await screen.findByRole("alert");
    expect(search()).toBeDisabled(); expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled();
    expect(locate).not.toHaveBeenCalled();
  });

  it("discards a pending callback and a previous result after catalogue replacement, then selects the remaining active entry", async () => {
    const fetch = http(); page(); await loaded(); await user.click(search());
    const oldSuccess = locate.mock.calls[0][0];
    fetch.mockResolvedValue(Response.json({ items: [far] }));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "list"] }); });
    await waitFor(() => expect(search()).toBeEnabled());
    await act(async () => oldSuccess({ coords: near })); expect(result()).not.toBeInTheDocument();
    await user.click(search()); await act(async () => locate.mock.calls[1][0]({ coords: near }));
    expect(result()).toHaveAttribute("href", `/establecimientos/${far.id}`);
    fetch.mockResolvedValue(Response.json({ items: [] }));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "list"] }); });
    await screen.findByRole("heading", { name: "Todavía no hay establecimientos disponibles" });
    expect(result()).not.toBeInTheDocument(); expect(screen.queryByText(near.tradeName)).not.toBeInTheDocument();
    expect(locate).toHaveBeenCalledTimes(2);
  });

  it("ignores callbacks after leaving the page without starting a watch or another request", async () => {
    http(); const view = page(); await loaded(); await user.click(search()); view.unmount();
    await act(async () => locate.mock.calls[0][0]({ coords: near }));
    expect(result()).not.toBeInTheDocument(); expect(watch).not.toHaveBeenCalled(); expect(locate).toHaveBeenCalledOnce();
  });
});
