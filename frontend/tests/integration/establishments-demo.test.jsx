import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { resultFile, writeResult } from "../../../backend/db/evidence.js";
import { basename, resolve } from "node:path";
import process from "node:process";
import { parseEnv } from "node:util";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer } from "vite";
import App from "../../src/app/App/App.jsx";

// Explicit opt-in, read-only smoke test of existing development data, not I01.5.
describe.skipIf(process.env.CAFERACER_LIVE_DEMO !== "1")("persisted demo catalogue via HTTP and React", () => {
  const frontendRoot = basename(process.cwd()) === "frontend" ? process.cwd() : resolve(process.cwd(), "frontend");
  const fixtureUrl = resolve(frontendRoot, "../backend/db/seeds/establishments-demo.json");
  const evidenceUrl = resultFile("establishments-demo-http", "frontend");
  const report = { passed: false, checks: [], startedAt: new Date().toISOString() };
  let pool, api, vite, origin, fixtures, stored, countsBefore;
  const nativeFetch = globalThis.fetch;
  const venueOrder = ["CafeRacer Granada", "CafeRacer Málaga", "CafeRacer Sevilla"];
  const typeOrder = ["Barbería", "Cafetería", "Espacio cultural", "Estudio de tatuajes",
    "Exposición de motocicletas", "Librería", "Música y vinilos", "Restaurante", "Terraza"];

  beforeAll(async () => {
    try {
      const env = parseEnv(readFileSync(resolve(frontendRoot, "../backend/.env"), "utf8"));
      assert(["localhost", "127.0.0.1", "::1"].includes(env.PGHOST));
      assert.equal(env.PGDATABASE, "caferacer_dev");
      assert.equal(env.PGUSER, "caferacer_app");
      assert(env.PGPASSWORD);
      const { verifyFixture, developmentTarget } = await import("../../../backend/db/seeds/establishments-demo.js");
      const migratorEnv = parseEnv(readFileSync(resolve(frontendRoot, "../backend/.env.dbmate"), "utf8"));
      const target = developmentTarget(migratorEnv.DATABASE_URL);
      assert.equal(env.PGHOST, target.hostname.replace(/^\[|\]$/gu, ""));
      assert.equal(env.PGPORT ?? "5432", target.port || "5432");
      for (const key of ["PGHOST", "PGDATABASE", "PGUSER", "PGPASSWORD"]) process.env[key] = env[key];
      process.env.PGPORT = env.PGPORT ?? "5432";
      ({ pool } = await import("../../../backend/src/db/pool.js"));
      const { rows: [identity] } = await pool.query("SELECT current_database() AS database, current_user AS role");
      assert.equal(identity.database, "caferacer_dev"); assert.equal(identity.role, "caferacer_app");
      report.identity = identity;
      fixtures = JSON.parse(readFileSync(fixtureUrl, "utf8"));
      stored = [];
      for (const fixture of fixtures) stored.push(await verifyFixture(pool, fixture));
      countsBefore = await catalogueCounts();
      expect(countsBefore).toEqual({ establishments: 3, active: 3, types: 9,
        services: 18, available: 18, accounts: 3, zeroBalances: 3 });
      const { rows: types } = await pool.query("SELECT stp_name FROM public.service_types");
      expect(types.map(t => t.stp_name).sort()).toEqual([...typeOrder].sort());
      report.sql = stored;
      report.counts = countsBefore;
      report.scope = "three-establishments";
      report.checks.push("SQL: three active venues, nine exact types, eighteen available services and three accounts at zero");
      const { default: app } = await import("../../../backend/src/app.js");
      api = app.listen(0, "127.0.0.1"); await once(api, "listening");
      vite = await createServer({
        configFile: false, root: frontendRoot,
        server: { host: "127.0.0.1", port: 0, strictPort: true,
          proxy: { "/api": { target: `http://127.0.0.1:${api.address().port}` } } },
      });
      await vite.listen(); origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    } catch {
      // Vitest prints nested causes: do not retain private driver/configuration errors.
      report.failureCode = "LIVE_DEMO_SETUP_FAILED";
      throw new Error(`Live demo setup failed (${report.failureCode}); private details omitted.`);
    }
  });

  afterAll(async () => {
    if (vite) await vite.close();
    if (api) await new Promise(resolve => api.close(resolve));
    if (pool) await pool.end();
    report.finishedAt = new Date().toISOString();
    report.fixtureSha256 = createHash("sha256").update(readFileSync(fixtureUrl)).digest("hex");
    report.testSha256 = createHash("sha256").update(readFileSync(resolve(frontendRoot,
      "tests/integration/establishments-demo.test.jsx"))).digest("hex");
    report.browserRendered = false;
    report.rendering = "React DOM in jsdom with genuine Vite proxy, Express and PostgreSQL responses";
    if (!writeResult(evidenceUrl, report)) throw new Error("Demo result could not be written");
  });

  it("reads the ordered list, all three details and all persisted React cards", async () => {
    const listResponse = await nativeFetch(`${origin}/api/v1/establishments`);
    expect(listResponse.status).toBe(200);
    const list = await listResponse.json();
    expect(list.items).toEqual(venueOrder.map(name => {
      const index = fixtures.findIndex(f => f.establishment.est_trade_name === name);
      const venue = fixtures[index].establishment;
      return { id: stored[index].id, tradeName: name, address: venue.est_address,
        latitude: Number(venue.est_latitude), longitude: Number(venue.est_longitude) };
    }));
    report.listOrder = list.items.map(item => item.tradeName);
    report.checks.push("HTTP 200: three five-property summaries in API-43 order, numeric coordinates and generated string ids");
    for (const [index, fixture] of fixtures.entries()) {
      const detailResponse = await nativeFetch(`${origin}/api/v1/establishments/${stored[index].id}`);
      expect(detailResponse.status).toBe(200);
      const detail = await detailResponse.json();
      expect(Object.keys(detail).sort()).toEqual(["id", "tradeName", "address", "latitude", "longitude",
        "description", "openingHours", "contactPhone", "contactEmail", "operationalNotices", "services"].sort());
      expect(detail).toMatchObject({ ...list.items.find(item => item.id === stored[index].id),
        description: fixture.establishment.est_description, openingHours: fixture.establishment.est_opening_hours,
        contactPhone: fixture.establishment.est_contact_phone, contactEmail: fixture.establishment.est_contact_email,
        operationalNotices: null });
      expect(detail.services.map(s => s.name)).toEqual(typeOrder.flatMap(type =>
        fixture.services.filter(s => s.type === type).map(s => s.name)));
      const { rows } = await pool.query(`SELECT esv_id, esv_stp_id, esv_name
        FROM public.establishment_services WHERE esv_est_id = $1`, [stored[index].id]);
      for (const service of detail.services) {
        const expected = fixture.services.find(s => s.name === service.name);
        expect(service).toMatchObject({ type: { name: expected.type }, name: expected.name,
          description: expected.description, available: true });
        expect(Object.keys(service).sort()).toEqual(["id", "type", "name", "description", "available"].sort());
        expect(Object.keys(service.type).sort()).toEqual(["id", "name"]);
        expect(service.id).toMatch(/^[1-9]\d*$/u);
        expect(service.type.id).toBe(rows.find(row => row.esv_id === service.id)?.esv_stp_id);
      }
      report.checks.push(`HTTP 200: ${fixture.establishment.est_trade_name}, eleven properties and six exact services ordered by API-44`);
    }
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    // Public-feature scope: use an anonymous header; authentication has its own real browser/SQL test.
    client.setQueryData(["auth", "session"], { authenticated: false, user: null });
    vi.stubGlobal("fetch", (url, options) => nativeFetch(new URL(url, origin), options));
    window.history.replaceState(null, "", "/establecimientos");
    const { unmount } = render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
    try {
      for (const [index, fixture] of fixtures.entries()) {
        expect(await screen.findByRole("heading", { name: fixture.establishment.est_trade_name })).toBeVisible();
        expect(screen.getByText(fixture.establishment.est_address)).toBeVisible();
        expect(screen.getByRole("link", { name: `Ver establecimiento: ${fixture.establishment.est_trade_name}` }))
          .toHaveAttribute("href", `/establecimientos/${stored[index].id}`);
      }
      const cards = screen.getByRole("list", { name: "Establecimientos" });
      expect(within(cards).getAllByRole("heading").map(h => h.textContent)).toEqual(venueOrder);
      report.checks.push("React/jsdom: all three persisted cards and exact detail hrefs in API order, genuine HTTP fetch");
      await verifyFixturesUnchanged();
      report.passed = true;
    } finally { unmount(); client.clear(); window.history.replaceState(null, "", "/"); }
  });

  async function verifyFixturesUnchanged() {
    const { verifyFixture } = await import("../../../backend/db/seeds/establishments-demo.js");
    for (const [index, fixture] of fixtures.entries()) {
      expect(await verifyFixture(pool, fixture)).toEqual(stored[index]);
    }
    expect(await catalogueCounts()).toEqual(countsBefore);
    report.checks.push("SQL after HTTP/React: all fixtures, identities and catalogue counts unchanged; no SQL writes in this test");
  }

  async function catalogueCounts() {
    return (await pool.query(`SELECT
      (SELECT count(*)::int FROM public.establishments) AS establishments,
      (SELECT count(*)::int FROM public.establishments WHERE est_active) AS active,
      (SELECT count(*)::int FROM public.service_types) AS types,
      (SELECT count(*)::int FROM public.establishment_services) AS services,
      (SELECT count(*)::int FROM public.establishment_services WHERE esv_available) AS available,
      (SELECT count(*)::int FROM public.credit_accounts) AS accounts,
      (SELECT count(*)::int FROM public.credit_accounts WHERE cac_balance = 0 AND cac_usr_id IS NULL) AS "zeroBalances"
    `)).rows[0];
  }
});
