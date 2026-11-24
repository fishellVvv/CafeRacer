import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import HomePage from "./HomePage.jsx";

function page() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/"]}><App /></MemoryRouter></QueryClientProvider>);
}
const anonymous = { authenticated: false, user: null };

describe("IF-01 / R05F01T01 / CU-01: static public home", () => {
  it("presents the franchise and its proposal without requiring an account", async () => {
    const fetch = vi.fn(async () => Response.json({ items: [] })); vi.stubGlobal("fetch", fetch);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole("heading", { level: 1, name: "Ride. Coffee. Repeat." })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "en");
    expect(screen.getByText(/Descubre establecimientos, rutas y actividades/u)).toBeVisible();
    const explore = screen.getByRole("region", { name: "Explora CafeRacer" });
    const cards = within(explore).getAllByRole("article");
    expect(cards.map(card => card.getAttribute("aria-labelledby"))).toEqual(["home-establishments", "home-routes", "home-agenda"]);
    for (const [name, href] of [["Explorar establecimientos", "/establecimientos"], ["Explorar rutas", "/rutas"], ["Ver agenda", "/agenda"]]) {
      expect(within(explore).getByRole("link", { name })).toHaveAttribute("href", href);
    }
    expect(explore.querySelectorAll('[class*="exploreIcon"][aria-hidden="true"]')).toHaveLength(3);
    const parking = screen.getByRole("region", { name: "Tu moto también tiene su sitio" });
    expect(within(within(parking).getByRole("list", { name: "Cómo reservar aparcamiento" })).getAllByRole("listitem")).toHaveLength(3);
    for (const title of ["Elige tu local", "Consulta plazas", "Reserva tu sitio"]) {
      expect(within(parking).getByRole("heading", { name: title })).toBeVisible();
    }
    expect(within(parking).getByRole("link", { name: "Consultar aparcamiento" })).toHaveAttribute("href", "/aparcamiento");
    expect(await screen.findByText("No hay próximas actividades disponibles.")).toBeVisible();
    expect(fetch).toHaveBeenCalledWith("/api/v1/activities?type=all", expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it("shares accessible public landmarks and links only to implemented routes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(anonymous)));
    page(); await screen.findByRole("link", { name: "Iniciar sesión", exact: true });
    expect(screen.getByRole("banner")).toBeVisible(); expect(screen.getByRole("contentinfo")).toBeVisible();
    const main = screen.getByRole("main");
    expect(within(main).getAllByRole("region").map(region => region.getAttribute("aria-label") || region.querySelector("h1, h2")?.textContent.trim()))
      .toEqual(["Ride. Coffee. Repeat.", "Explora CafeRacer", "Nos vemos en la carretera", "La ruta en la cabeza", "Tu moto también tiene su sitio"]);
    expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", `#${main.id}`);
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    for (const region of within(main).getAllByRole("region")) expect(region).toHaveAccessibleName();
    expect(screen.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
    const implemented = new Set(["/", "#contenido", "/establecimientos", "/rutas", "/agenda", "/merchandising", "/aparcamiento", "/registro", "/iniciar-sesion", "https://www.instagram.com/", "https://www.youtube.com/", "https://www.facebook.com/"]);
    for (const link of screen.getAllByRole("link")) expect(implemented.has(link.getAttribute("href"))).toBe(true);
    expect(within(within(main).getByRole("region", { name: "Explora CafeRacer" })).getByRole("link", { name: "Explorar rutas" })).toHaveAttribute("href", "/rutas");
    expect(within(main).getByRole("link", { name: "Ver agenda" })).toHaveAttribute("href", "/agenda");
    expect(within(main).getByRole("heading", { name: "La ruta en la cabeza", exact: true })).toBeVisible();
    expect(within(main).getByRole("link", { name: "Ver merchandising" })).toHaveAttribute("href", "/merchandising");
    expect(screen.queryByText(/^Próximamente/u)).not.toBeInTheDocument();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("keeps the static presentation public when the optional session check fails", async () => {
    const fetch = vi.fn(async () => { throw new TypeError("Offline"); }); vi.stubGlobal("fetch", fetch);
    page(); await screen.findByRole("button", { name: "Comprobar acceso" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ride. Coffee. Repeat.");
    expect(within(screen.getByRole("region", { name: "Ride. Coffee. Repeat." })).getByRole("link", { name: "Explorar rutas" })).toBeVisible();
    expect(fetch.mock.calls.every(([path]) => ["/api/v1/auth/session", "/api/v1/activities?type=all"].includes(path))).toBe(true);
    expect(screen.queryByText(/Estado de la API/u)).not.toBeInTheDocument();
  });

  it("adapts the existing header to an authenticated user without hiding public information", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ authenticated: true,
      user: { id: "5", name: "Eva", administrativeRole: null, managedEstablishmentId: null } })));
    page(); await userEvent.setup().click(await screen.findByRole("button", { name: "Opciones de cuenta de Eva" }));
    expect(screen.getByRole("link", { name: "Mi cuenta", exact: true })).toHaveAttribute("href", "/cuenta");
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Crear cuenta" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ride. Coffee. Repeat." })).toBeVisible();
  });

  it("opens the existing routes list from the hero without a full-page navigation", async () => {
    const fetch = vi.fn(async path => Response.json(path === "/api/v1/auth/session" ? anonymous : { items: [] }));
    vi.stubGlobal("fetch", fetch); page();
    const originalDocument = document;
    await userEvent.setup().click(within(screen.getByRole("region", { name: "Ride. Coffee. Repeat." })).getByRole("link", { name: "Explorar rutas" }));
    expect(await screen.findByRole("heading", { name: "Rutas para disfrutar" })).toBeVisible();
    expect(document).toBe(originalDocument);
    expect(await screen.findByText("Todavía no hay rutas publicadas.")).toBeVisible();
    expect(fetch.mock.calls.some(([path]) => path === "/api/v1/routes")).toBe(true);
  });
});
