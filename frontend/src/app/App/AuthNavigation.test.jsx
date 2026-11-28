import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App.jsx";

const anonymous = { authenticated: false, user: null };
function renderApp(path) {
  window.history.replaceState(null, "", path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["activities", "list", "all"], { items: [] });
  vi.stubGlobal("fetch", vi.fn(async path => path === "/api/v1/auth/session" ? Response.json(anonymous) : Response.json({ items: [] })));
  render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
}
afterEach(() => window.history.replaceState(null, "", "/"));

it.each(["/iniciar-sesion", "/registro"])("opens %s as a modal over home on direct entry", async path => {
  renderApp(path);
  expect(await screen.findByRole("dialog", { name: path === "/registro" ? "Crear una cuenta" : "Iniciar sesión" })).toBeVisible();
  expect(document.querySelector("main")).toHaveTextContent("Ride. Coffee. Repeat.");
  expect(document.querySelector("main").parentElement.parentElement.closest("[inert]")).not.toBeNull();
  await userEvent.setup().click(screen.getByRole("button", { name: path === "/registro" ? "Cerrar registro" : "Cerrar inicio de sesión" }));
  expect(window.location.pathname).toBe("/");
});

it("keeps the public background and return destination while switching forms after a protected entry", async () => {
  renderApp("/");
  const user = userEvent.setup();
  await user.click(within(screen.getByRole("navigation", { name: "Navegación principal" })).getByRole("link", { name: "Aparcamiento" }));
  let dialog = await screen.findByRole("dialog", { name: "Iniciar sesión" });
  expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/aparcamiento");
  expect(document.querySelector("main")).toHaveTextContent("Ride. Coffee. Repeat.");
  await user.click(within(dialog).getByRole("link", { name: "Regístrate" }));
  dialog = await screen.findByRole("dialog", { name: "Crear una cuenta" });
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  await user.click(within(dialog).getByRole("link", { name: "Iniciar sesión" }));
  dialog = await screen.findByRole("dialog", { name: "Iniciar sesión" });
  expect(new URLSearchParams(window.location.search).get("returnTo")).toBe("/aparcamiento");
  await user.click(within(dialog).getByRole("button", { name: "Cerrar inicio de sesión" }));
  await screen.findByRole("heading", { name: /ride\. coffee\. repeat\./i });
  expect(window.location.pathname).toBe("/");
});
