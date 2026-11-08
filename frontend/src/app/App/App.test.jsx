import { useQueryClient } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import Providers from "../Providers/Providers.jsx";

let queryClient;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  const { result, unmount } = renderHook(() => useQueryClient(), {
    wrapper: Providers,
  });
  queryClient = result.current;
  unmount();
  queryClient.clear();
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () =>
    Response.json({ status: "ok" }),
  ));
});

afterEach(() => {
  queryClient.clear();
  window.history.replaceState(null, "", "/");
});

describe("initial routes with the application providers", () => {
  it("renders the technical home page and its API status", async () => {
    render(<Providers><App /></Providers>);

    expect(screen.getByRole("heading", { name: "CafeRacer" })).toBeVisible();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Estado de la API: ok"));
    expect(fetch).toHaveBeenCalledWith("/api/v1/health", expect.any(Object));
  });

  it.each(["/inexistente", "/ruta/inexistente"])(
    "renders the fallback at %s without requesting health",
    (path) => {
      window.history.replaceState(null, "", path);
      render(<Providers><App /></Providers>);

      expect(screen.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
      expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("intercepts the return link and responds to back and forward history", async () => {
    window.history.replaceState(null, "", "/inexistente");
    render(<Providers><App /></Providers>);
    const originalDocument = window.document;
    let navigationEvent;
    const recordClick = (event) => { navigationEvent = event; };
    document.addEventListener("click", recordClick, { once: true });

    await userEvent.setup().click(screen.getByRole("link", { name: "Volver al inicio" }));

    expect(navigationEvent.defaultPrevented).toBe(true);
    expect(window.document).toBe(originalDocument);
    expect(window.location.pathname).toBe("/");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Estado de la API: ok"));

    await act(async () => { window.history.back(); });
    expect(await screen.findByRole("heading", { name: "Página no encontrada" })).toBeVisible();
    expect(window.location.pathname).toBe("/inexistente");

    await act(async () => { window.history.forward(); });
    expect(await screen.findByRole("heading", { name: "CafeRacer" })).toBeVisible();
    expect(window.location.pathname).toBe("/");
  });
});
