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
  it("presents the franchise and its proposal without fetching content or requiring an account", () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    render(<MemoryRouter><HomePage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Ride. Coffee. Repeat." })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "en");
    expect(screen.getByText(/franquicia de cafeterías de temática motera/u)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Tu próxima parada empieza aquí" })).toBeVisible();
    expect(within(screen.getByRole("list", { name: "Cómo reservar aparcamiento" })).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText(/No necesitas membresía/u)).toBeVisible();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shares accessible public landmarks and links only to implemented routes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(anonymous)));
    page(); await screen.findByRole("link", { name: "Iniciar sesión", exact: true });
    expect(screen.getByRole("banner")).toBeVisible(); expect(screen.getByRole("contentinfo")).toBeVisible();
    const main = screen.getByRole("main");
    expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", `#${main.id}`);
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    for (const region of within(main).getAllByRole("region")) expect(region).toHaveAccessibleName();
    expect(screen.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
    const implemented = new Set(["/", "#contenido", "/establecimientos", "/rutas", "/agenda", "/merchandising", "/aparcamiento", "/registro", "/iniciar-sesion", "https://www.instagram.com/", "https://www.youtube.com/", "https://www.facebook.com/"]);
    for (const link of screen.getAllByRole("link")) expect(implemented.has(link.getAttribute("href"))).toBe(true);
    expect(within(main).getByRole("link", { name: "Ver rutas" })).toHaveAttribute("href", "/rutas");
    expect(within(main).getByRole("link", { name: "Ver agenda" })).toHaveAttribute("href", "/agenda");
    expect(within(main).getByRole("heading", { name: "Merchandising", exact: true })).toBeVisible();
    expect(within(main).getByRole("link", { name: "Ver merchandising" })).toHaveAttribute("href", "/merchandising");
    expect(screen.queryByText(/^Próximamente/u)).not.toBeInTheDocument();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("keeps the static presentation public when the optional session check fails", async () => {
    const fetch = vi.fn(async () => { throw new TypeError("Offline"); }); vi.stubGlobal("fetch", fetch);
    page(); await screen.findByRole("button", { name: "Comprobar acceso" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ride. Coffee. Repeat.");
    expect(screen.getByRole("link", { name: "Descubrir establecimientos" })).toBeVisible();
    expect(fetch.mock.calls.every(([path]) => path === "/api/v1/auth/session")).toBe(true);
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

  it("opens the existing establishment list from the hero without a full-page navigation", async () => {
    const fetch = vi.fn(async path => Response.json(path === "/api/v1/auth/session" ? anonymous : { items: [] }));
    vi.stubGlobal("fetch", fetch); page();
    const originalDocument = document;
    await userEvent.setup().click(screen.getByRole("link", { name: "Descubrir establecimientos" }));
    expect(await screen.findByRole("heading", { name: "Nuestros establecimientos" })).toBeVisible();
    expect(document).toBe(originalDocument);
    expect(await screen.findByRole("heading", { name: "Todavía no hay establecimientos disponibles" })).toBeVisible();
    expect(fetch.mock.calls.some(([path]) => path === "/api/v1/establishments")).toBe(true);
  });
});
