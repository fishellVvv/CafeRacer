import process from "node:process";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import App from "../../src/app/App/App.jsx";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";

import { startPublicFrontend } from "../support/public-frontend.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-02/03 through real isolated PostgreSQL", () => {
  let db, frontend, fixtures, client;
  const requests = [];

  const nativeFetch = globalThis.fetch;
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); frontend = await startPublicFrontend(db.config.app);
  }, 20000);
  afterEach(() => { client?.clear(); window.history.replaceState(null, "", "/"); });
  afterAll(async () => {
    try {
      if (frontend) await frontend.close();
      if (db?.before) { await db.cleanup(); await db.verifyRestored(); }
    } finally { if (db) await db.close(); }
  });
  function renderPage(path = "/establecimientos") {
    vi.stubGlobal("fetch", async (url, options) => {
      const response = await nativeFetch(new URL(url, frontend.origin), options);
      requests.push({ path: url, status: response.status }); return response;
    });
    client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    // Public-feature scope: use an anonymous header; authentication has its own real browser/SQL test.
    client.setQueryData(["auth", "session"], { authenticated: false, user: null });
    window.history.replaceState(null, "", path);
    return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
  }
  async function navigate(path) {
    await act(async () => { window.history.pushState(null, "", path); window.dispatchEvent(new PopStateEvent("popstate")); });
  }

  it("Persisted empty list renders empty, never technical error", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Todavía no hay establecimientos disponibles" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  describe("Committed test catalogue", () => {
    beforeAll(async () => { fixtures = await db.load(); });
    it("Active list → matching BIGINT detail with available services → cached list", async () => {
      const user = userEvent.setup(); renderPage();
      const list = await screen.findByRole("list", { name: "Establecimientos" });
      expect(within(list).getAllByRole("article")).toHaveLength(5);
      expect(within(list).getAllByRole("link").map(a => a.getAttribute("href")))
        .toEqual(db.activeIds().map(id => `/establecimientos/${id}`));
      expect(screen.queryByText(fixtures.venues.inactive.est_trade_name)).not.toBeInTheDocument();
      const full = fixtures.venues.full;
      await user.click(within(list).getAllByRole("link").find(a => a.getAttribute("href") === `/establecimientos/${full.est_id}`));
      expect(await screen.findByRole("heading", { name: full.est_trade_name, level: 1 })).toBeVisible();
      expect(window.location.pathname).toBe(`/establecimientos/${full.est_id}`);
      const hero = within(screen.getByRole("region", { name: full.est_trade_name }));
      expect(hero.getByText(full.est_description)).toBeVisible();
      for (const value of [full.est_opening_hours, full.est_contact_phone, full.est_contact_email, full.est_operational_notices]) expect(screen.getByText(value)).toBeVisible();
      const services = screen.getByRole("list", { name: "Servicios del establecimiento" });
      expect(within(services).queryByText(/^(No )?disponible$/iu)).not.toBeInTheDocument();
      expect(within(services).getAllByRole("heading").map(h => h.textContent))
        .toEqual(["Barra", "Terraza", "Lecturas"]);
      await user.click(screen.getByRole("link", { name: /Volver a establecimientos/ }));
      expect(await screen.findByRole("list", { name: "Establecimientos" })).toBeVisible();
      expect(requests.filter(r => r.path === "/api/v1/establishments")).toHaveLength(2); // previous empty test + this mount
      expect(screen.getAllByRole("main")).toHaveLength(1);
      expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", "#contenido");
    });
    it("Different persisted ids show their own nulls and empty services without prior detail", async () => {
      renderPage(`/establecimientos/${fixtures.venues.full.est_id}`);
      await screen.findByRole("heading", { name: fixtures.venues.full.est_trade_name, level: 1 });
      await navigate(`/establecimientos/${fixtures.venues.nulls.est_id}`);
      expect(await screen.findByRole("heading", { name: fixtures.venues.nulls.est_trade_name, level: 1 })).toBeVisible();
      for (const name of ["Contacto", "Horario", "Avisos del local"]) expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument();
      expect(screen.queryByText(fixtures.venues.full.est_description)).not.toBeInTheDocument();
      expect(screen.getByText("No hay servicios disponibles para este establecimiento.")).toBeVisible();
      expect(window.location.pathname).toBe("/establecimientos/9223372036854775807");
      await navigate(`/establecimientos/${fixtures.venues.empty.est_id}`);
      expect(await screen.findByText("No hay servicios disponibles para este establecimiento.")).toBeVisible();
      expect(screen.queryByRole("list", { name: "Servicios del establecimiento" })).not.toBeInTheDocument();
    });
    it("Persisted inactive and nonexistent routes have the same public unavailable state", async () => {
      renderPage(`/establecimientos/${fixtures.venues.inactive.est_id}`);
      expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
      expect(screen.queryByText(fixtures.venues.inactive.est_trade_name)).not.toBeInTheDocument();
      await navigate("/establecimientos/9223372036854775806");
      expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
      expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    });
  });
});
