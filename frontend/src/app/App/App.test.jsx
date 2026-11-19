import { useQueryClient } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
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
    Response.json({ authenticated: false, user: null }),
  ));
});

afterEach(() => {
  queryClient.clear();
  window.history.replaceState(null, "", "/");
});

describe("public routes with the application providers", () => {
  it("updates the title when navigating from the home page to registration", async () => {
    render(<Providers><BrowserRouter><App /></BrowserRouter></Providers>);
    expect(document.title).toBe("Inicio · CafeRacer");
    await screen.findByRole("link", { name: "Iniciar sesión", exact: true });
    await userEvent.setup().click(screen.getByRole("link", { name: "Iniciar sesión", exact: true }));
    await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(document.title).toBe("Iniciar sesión · CafeRacer");
    await userEvent.setup().click(screen.getByRole("link", { name: "Crear una cuenta" }));
    await screen.findByRole("heading", { name: "Crear una cuenta" });
    expect(document.title).toBe("Crear cuenta · CafeRacer");
  });
  it("renders the public home in the shared layout without requesting health", async () => {
    render(<Providers><BrowserRouter><App /></BrowserRouter></Providers>);

    expect(screen.getByRole("heading", { name: "Ride. Coffee. Repeat.", level: 1 })).toBeVisible();
    await screen.findByRole("link", { name: "Iniciar sesión", exact: true });
    expect(screen.getByRole("main")).toHaveAttribute("id", "contenido");
    expect(fetch.mock.calls.some(([url]) => url === "/api/v1/health")).toBe(false);
  });

  it.each(["/inexistente", "/ruta/inexistente"])(
    "renders the fallback at %s without requesting health",
    (path) => {
      window.history.replaceState(null, "", path);
      render(<Providers><BrowserRouter><App /></BrowserRouter></Providers>);

      expect(screen.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
      expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("intercepts the return link and responds to back and forward history", async () => {
    window.history.replaceState(null, "", "/inexistente");
    render(<Providers><BrowserRouter><App /></BrowserRouter></Providers>);
    const originalDocument = window.document;
    let navigationEvent;
    const recordClick = (event) => { navigationEvent = event; };
    document.addEventListener("click", recordClick, { once: true });

    await userEvent.setup().click(screen.getByRole("link", { name: "Volver al inicio" }));

    expect(navigationEvent.defaultPrevented).toBe(true);
    expect(window.document).toBe(originalDocument);
    expect(window.location.pathname).toBe("/");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Ride. Coffee. Repeat." })).toBeVisible());

    await act(async () => { window.history.back(); });
    expect(await screen.findByRole("heading", { name: "Página no encontrada" })).toBeVisible();
    expect(window.location.pathname).toBe("/inexistente");

    await act(async () => { window.history.forward(); });
    expect(await screen.findByRole("heading", { name: "Ride. Coffee. Repeat." })).toBeVisible();
    expect(window.location.pathname).toBe("/");
  });
});
