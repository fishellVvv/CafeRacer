import process from "node:process";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import App from "../../src/app/App/App.jsx";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { integrationEvidence } from "../../../backend/tests/support/integration-evidence.js";
import { startPublicFrontend } from "../support/public-frontend.js";
import { repoPath } from "../../../backend/tests/support/paths.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("IF-02/03 through real isolated PostgreSQL", () => {
  let db, frontend, fixtures, evidence, client;
  const nativeFetch = globalThis.fetch;
  beforeAll(async () => {
    evidence = integrationEvidence(repoPath("frontend/test-results/establishments-postgres/latest.json"), [
      ["test", repoPath("frontend/tests/integration/establishments-postgres.test.jsx")],
      ["fixtures", repoPath("backend/tests/support/establishments-fixtures.js")],
      ["sandbox", repoPath("backend/tests/support/postgres-sandbox.js")],
    ]);
    evidence.run.rendering = "React DOM/jsdom; genuine HTTP, Vite, Express and PostgreSQL 18";
    evidence.run.requests = [];
    await evidence.check("Test preflight and temporary servers", async () => {
      db = await new PostgresSandbox().open(); frontend = await startPublicFrontend(db.config.app);
    });
  }, 20000);
  afterEach(() => { client?.clear(); window.history.replaceState(null, "", "/"); });
  afterAll(async () => {
    try {
      if (frontend) await frontend.close();
      if (db?.before) { await db.cleanup(); evidence.run.database = await db.verifyRestored(); }
    } finally { if (db) await db.close(); evidence?.save(); }
  });
  function renderPage(path = "/establecimientos") {
    vi.stubGlobal("fetch", async (url, options) => {
      const response = await nativeFetch(new URL(url, frontend.origin), options);
      evidence.run.requests.push({ path: url, status: response.status }); return response;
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
  const check = (name, fn) => it(name, () => evidence.check(name, fn));
  check("Persisted empty list renders empty, never technical error", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Todavía no hay establecimientos disponibles" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  describe("Committed test catalogue", () => {
    beforeAll(async () => { fixtures = await db.load(); });
    check("Active list → matching BIGINT detail with unavailable services → cached list", async () => {
      const user = userEvent.setup(); renderPage();
      const list = await screen.findByRole("list", { name: "Establecimientos" });
      expect(within(list).getAllByRole("listitem")).toHaveLength(5);
      expect(within(list).getAllByRole("link").map(a => a.getAttribute("href")))
        .toEqual(db.activeIds().map(id => `/establecimientos/${id}`));
      expect(screen.queryByText(fixtures.venues.inactive.est_trade_name)).not.toBeInTheDocument();
      const full = fixtures.venues.full;
      await user.click(within(list).getAllByRole("link").find(a => a.getAttribute("href") === `/establecimientos/${full.est_id}`));
      expect(await screen.findByRole("heading", { name: full.est_trade_name, level: 1 })).toBeVisible();
      expect(window.location.pathname).toBe(`/establecimientos/${full.est_id}`);
      for (const value of [full.est_description, full.est_opening_hours, full.est_contact_phone, full.est_contact_email, full.est_operational_notices]) expect(screen.getByText(value)).toBeVisible();
      const services = screen.getByRole("list", { name: "Servicios del establecimiento" });
      expect(within(services).getAllByText("No disponible")).toHaveLength(2);
      expect(within(services).getAllByRole("heading").map(h => h.textContent))
        .toEqual(["Barra", "Barra", "Terraza", fixtures.types.coffee.stp_name, "Lecturas"]);
      await user.click(screen.getByRole("link", { name: /Volver a establecimientos/ }));
      expect(await screen.findByRole("list", { name: "Establecimientos" })).toBeVisible();
      expect(evidence.run.requests.filter(r => r.path === "/api/v1/establishments")).toHaveLength(2); // previous empty test + this mount
      expect(screen.getAllByRole("main")).toHaveLength(1);
      expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", "#contenido");
    });
    check("Different persisted ids show their own nulls and empty services without prior detail", async () => {
      renderPage(`/establecimientos/${fixtures.venues.full.est_id}`);
      await screen.findByRole("heading", { name: fixtures.venues.full.est_trade_name, level: 1 });
      await navigate(`/establecimientos/${fixtures.venues.nulls.est_id}`);
      expect(await screen.findByRole("heading", { name: fixtures.venues.nulls.est_trade_name, level: 1 })).toBeVisible();
      for (const name of ["Contacto", "Horario", "Avisos del establecimiento"]) expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument();
      expect(screen.queryByText(fixtures.venues.full.est_description)).not.toBeInTheDocument();
      expect(screen.getByText("No disponible")).toBeVisible();
      expect(window.location.pathname).toBe("/establecimientos/9223372036854775807");
      await navigate(`/establecimientos/${fixtures.venues.empty.est_id}`);
      expect(await screen.findByText("No hay servicios informados para este establecimiento.")).toBeVisible();
      expect(screen.queryByRole("list", { name: "Servicios del establecimiento" })).not.toBeInTheDocument();
    });
    check("Persisted inactive and nonexistent routes have the same public unavailable state", async () => {
      renderPage(`/establecimientos/${fixtures.venues.inactive.est_id}`);
      expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
      expect(screen.queryByText(fixtures.venues.inactive.est_trade_name)).not.toBeInTheDocument();
      await navigate("/establecimientos/9223372036854775806");
      expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
      expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    });
  });
});
