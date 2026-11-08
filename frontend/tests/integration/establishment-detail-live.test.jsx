import assert from "node:assert/strict";

import { once } from "node:events";
import { readFileSync } from "node:fs";

import { basename, resolve } from "node:path";
import process from "node:process";
import { parseEnv } from "node:util";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer } from "vite";
import App from "../../src/app/App/App.jsx";
import { verifyFixture } from "../../../backend/db/seeds/establishments-demo.js";

// Explicit opt-in for read-only checks of existing development fixtures.
describe.skipIf(process.env.CAFERACER_LIVE_DETAIL !== "1")("IF-03 with existing PostgreSQL data", () => {
  const root = basename(process.cwd()) === "frontend" ? process.cwd() : resolve(process.cwd(), "frontend");
  const dataPath = resolve(root, "../backend/db/seeds/establishments-demo.json");

  const requests = [];
  const nativeFetch = globalThis.fetch;

  let pool, api, vite, origin, fixtures, stored, tables, before;

  beforeAll(async () => {
    try {
      const env = parseEnv(readFileSync(resolve(root, "../backend/.env"), "utf8"));
      const migrationEnv = parseEnv(readFileSync(resolve(root, "../backend/.env.dbmate"), "utf8"));
      const { developmentTarget } = await import("../../../backend/db/seeds/establishments-demo.js");
      const target = developmentTarget(migrationEnv.DATABASE_URL);
      assert.equal(env.PGDATABASE, "caferacer_dev"); assert.equal(env.PGUSER, "caferacer_app");
      assert.equal(env.PGHOST, target.hostname.replace(/^\[|\]$/gu, ""));
      assert.equal(env.PGPORT ?? "5432", target.port || "5432"); assert(env.PGPASSWORD);
      for (const key of ["PGHOST", "PGDATABASE", "PGUSER", "PGPASSWORD"]) process.env[key] = env[key];
      process.env.PGPORT = env.PGPORT ?? "5432";
      ({ pool } = await import("../../../backend/src/db/pool.js"));
      const { rows: [identity] } = await pool.query("SELECT current_database() AS database, current_user AS role");
      assert.equal(identity.database, "caferacer_dev"); assert.equal(identity.role, "caferacer_app");

      const migration = readFileSync(resolve(root, "../backend/db/migrations/20261105195930_initial_schema.sql"), "utf8");
      tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)\s*\(\s*(\w+)\s/gu)]
        .map(m => ({ table: m[1], key: m[2] })); assert.equal(tables.length, 23);
      before = await snapshot();
      fixtures = JSON.parse(readFileSync(dataPath, "utf8")); stored = [];
      for (const fixture of fixtures) stored.push(await verifyFixture(pool, fixture));

      const { rows: [absent] } = await pool.query("SELECT EXISTS (SELECT 1 FROM public.establishments WHERE est_id = $1) AS found", ["9223372036854775807"]);
      assert.equal(absent.found, false);
      const { default: app } = await import("../../../backend/src/app.js");
      api = app.listen(0, "127.0.0.1"); await once(api, "listening");
      vite = await createServer({ configFile: false, root, server: { host: "127.0.0.1", port: 0,
        strictPort: true, proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } } });
      await vite.listen(); origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    } catch {

      throw new Error("Live detail setup failed; private configuration and driver details omitted.");
    }
  });

  afterAll(async () => {
    if (vite) await vite.close();
    if (api) await new Promise(done => api.close(done));
    if (pool) await pool.end();

  });

  it("navigates through all persisted details, returns to cached list and handles real 400/404", async () => {
    vi.stubGlobal("fetch", async (url, options) => {
      const response = await nativeFetch(new URL(url, origin), options);
      requests.push({ path: url, status: response.status }); return response;
    });
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    // Public-feature scope: use an anonymous header; authentication has its own real browser/SQL test.
    client.setQueryData(["auth", "session"], { authenticated: false, user: null });
    window.history.replaceState(null, "", "/establecimientos");
    const { unmount } = render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
    try {
      const user = userEvent.setup();
      for (const name of ["CafeRacer Granada", "CafeRacer Málaga", "CafeRacer Sevilla"]) {
        const index = fixtures.findIndex(f => f.establishment.est_trade_name === name);
        const fixture = fixtures[index]; const venue = fixture.establishment;
        await user.click(await screen.findByRole("link", { name: `Ver establecimiento: ${name}` }));
        expect(await screen.findByRole("heading", { level: 1, name })).toBeVisible();
        expect(window.location.pathname).toBe(`/establecimientos/${stored[index].id}`);
        expect(screen.getByText(venue.est_description)).toBeVisible();
        const visit = screen.getByRole("region", { name: "Planea tu visita" });
        for (const value of [venue.est_address, venue.est_opening_hours, venue.est_contact_phone, venue.est_contact_email]) {
          expect(within(visit).getByText(value)).toBeVisible();
        }
        const services = screen.getByRole("list", { name: "Servicios del establecimiento" });
        expect(within(services).getAllByRole("listitem")).toHaveLength(6);
        for (const service of fixture.services) {
          expect(within(services).getByRole("heading", { name: service.name })).toBeVisible();
          expect(within(services).getByText(service.description)).toBeVisible();
        }
        expect(within(services).getAllByText("Disponible")).toHaveLength(6);
        expect(screen.queryByRole("heading", { name: "Avisos del establecimiento" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("link", { name: /Volver a establecimientos/ }));
        expect(await screen.findByRole("list", { name: "Establecimientos" })).toBeVisible();
      }
      expect(requests.filter(r => r.path === "/api/v1/establishments")).toHaveLength(1);

      await navigate("/establecimientos/01");
      expect(await screen.findByRole("heading", { name: "Dirección de establecimiento no válida" })).toBeVisible();
      await navigate("/establecimientos/9223372036854775807");
      expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
      expect(requests.filter(r => r.status === 400)).toHaveLength(1);
      expect(requests.filter(r => r.status === 404)).toHaveLength(1);

      const after = await snapshot(); expect(after).toEqual(before);
      for (const fixture of fixtures) await verifyFixture(pool, fixture);

    } finally { unmount(); client.clear(); window.history.replaceState(null, "", "/"); }
  });

  async function navigate(path) {
    await act(async () => { window.history.pushState(null, "", path); window.dispatchEvent(new PopStateEvent("popstate")); });
  }
  async function snapshot() {
    const result = {};
    for (const { table, key } of tables) result[table] = (await pool.query(`SELECT count(*)::int AS count,
      COALESCE(array_agg(${key}::text ORDER BY ${key}),ARRAY[]::text[]) AS ids
      FROM public.${table} AS t`)).rows[0];
    return result;
  }
});
