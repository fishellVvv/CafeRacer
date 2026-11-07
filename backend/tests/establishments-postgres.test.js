import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.mjs";
import { startPublicApi } from "./support/public-api.mjs";
import { integrationEvidence } from "./support/integration-evidence.mjs";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-48 with isolated PostgreSQL 18", () => {
  let db, api, evidence, fixtures;
  const ids = new Set();
  beforeAll(async () => {
    evidence = integrationEvidence(new URL("./evidence/establishments-postgres.results.json", import.meta.url), [
      ["test", new URL("./establishments-postgres.test.js", import.meta.url)],
      ["sandbox", new URL("./support/postgres-sandbox.mjs", import.meta.url)],
      ["fixtures", new URL("./support/establishments-fixtures.mjs", import.meta.url)],
      ["migration", new URL("../db/migrations/20261105195930_initial_schema.sql", import.meta.url)],
    ]);
    await evidence.check("Preflight: local test identity, migration, 23 empty tables and existing privileges", async () => {
      db = await new PostgresSandbox().open(); api = await startPublicApi(db.config.app);
      evidence.run.requests = [];
    });
  });
  afterAll(async () => {
    try {
      if (api) await api.close();
      if (db?.before) { await db.cleanup(); evidence.run.database = await db.verifyRestored(); }
    } finally { if (db) await db.close(); evidence?.save(); }
  });

  async function get(path, status) {
    const response = await request(api.server).get("/api/v1" + path)
      .set("Accept", "application/json").set("X-Request-ID", "untrusted-integration-marker").expect(status);
    expect(response.headers["content-type"]).toMatch(status >= 400 ? /^application\/problem\+json/u : /^application\/json/u);
    const id = response.headers["x-request-id"];
    expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u);
    expect(ids.has(id)).toBe(false); ids.add(id);
    evidence.run.requests.push({ path, status });
    if (status >= 400) {
      expect(response.body).toMatchObject({ type: "about:blank", status, title: expect.any(String), detail: expect.any(String) });
      expect(JSON.stringify(response.body)).not.toMatch(/SELECT|password|connectionString|stack|untrusted-integration-marker/u);
    }
    return response.body;
  }
  const check = (name, fn) => it(name, () => evidence.check(name, fn));

  check("Empty persisted catalogue is 200 items [], health is preserved", async () => {
    expect(await get("/establishments", 200)).toEqual({ items: [] });
    expect(await get("/health", 200)).toEqual({ status: "ok" });
  });
  check("A failing test body still deletes only its recorded fixtures and restores all 23 tables", async () => {
    const failure = new Error("Controlled fixture-body failure");
    async function failingBody() {
      try { await db.load(); throw failure; }
      finally { await db.cleanup(); }
    }
    await expect(failingBody()).rejects.toBe(failure);
    expect((await db.verifyRestored()).rowsUnchanged).toBe(true);
  });

  describe("Committed fixtures visible to independent application connections", () => {
    beforeAll(async () => { fixtures = await db.load(); });
    afterAll(async () => { await db.cleanup(); });

    check("R05F02T01: principal fields, two schedules, nulls, states, coordinates and same-type services persist", async () => {
      const { venues, services } = fixtures;
      const { rows } = await db.application.query("SELECT * FROM public.establishments ORDER BY est_id");
      expect(rows).toHaveLength(6);
      expect(rows.find(r => r.est_id === venues.full.est_id)).toEqual(venues.full);
      expect(rows.find(r => r.est_id === venues.inactive.est_id)).toMatchObject({ est_active: false, est_latitude: null, est_longitude: null });
      expect(services.barHigh.esv_stp_id).toBe(services.nulls.esv_stp_id);
      expect(services.barHigh.esv_est_id).not.toBe(services.nulls.esv_est_id);
      expect(venues.tieA.est_opening_hours).toBe("Domingos, 10:00–14:00");
      expect(venues.full.est_opening_hours).not.toBe(venues.tieA.est_opening_hours);
    });
    check("API-43: active filter, case-insensitive ties, numeric id tie-break and exactly five typed public fields", async () => {
      const body = await get("/establishments", 200);
      expect(Object.keys(body)).toEqual(["items"]);
      expect(body.items.map(v => v.id)).toEqual(db.activeIds());
      for (const row of body.items) {
        expect(Object.keys(row).sort()).toEqual(["address", "id", "latitude", "longitude", "tradeName"]);
        expect(typeof row.id).toBe("string"); expect(Number.isFinite(row.latitude)).toBe(true);
        expect(Number.isFinite(row.longitude)).toBe(true);
        expect(Math.abs(row.latitude)).toBeLessThanOrEqual(90); expect(Math.abs(row.longitude)).toBeLessThanOrEqual(180);
      }
      expect(body.items.map(v => v.id)).toContain("9223372036854775807");
    });
    check("API-10–13/44: exact complete detail, repeated names/types, null names last, all availabilities, nested BIGINT", async () => {
      const { venues: v, services: s, types } = fixtures;
      const body = await get(`/establishments/${v.full.est_id}`, 200);
      expect(Object.keys(body).sort()).toEqual(["id", "tradeName", "address", "latitude", "longitude", "description",
        "openingHours", "contactPhone", "contactEmail", "operationalNotices", "services"].sort());
      expect(body).toMatchObject({ id: v.full.est_id, tradeName: v.full.est_trade_name, description: v.full.est_description,
        openingHours: v.full.est_opening_hours, contactPhone: v.full.est_contact_phone,
        contactEmail: v.full.est_contact_email, operationalNotices: v.full.est_operational_notices,
        latitude: 40.416775, longitude: -3.70379 });
      expect(body.services.map(s => s.id)).toEqual([s.barLow.esv_id, s.barHigh.esv_id, s.terrace.esv_id, s.unnamed.esv_id, s.books.esv_id]);
      expect(body.services.map(s => s.available)).toEqual([false, true, true, false, true]);
      for (const service of body.services) {
        expect(Object.keys(service).sort()).toEqual(["available", "description", "id", "name", "type"]);
        expect(Object.keys(service.type).sort()).toEqual(["id", "name"]);
        expect(typeof service.id).toBe("string"); expect(typeof service.type.id).toBe("string");
      }
      expect(body.services[1].id).toBe("9007199254740997");
      expect(body.services.at(-1).type).toEqual({ id: "9007199254740995", name: types.books.stp_name });
      expect(body.services[3]).toMatchObject({ name: null, description: null });
    });
    check("Optional fields remain explicit null; an independent establishment has services []", async () => {
      const nulls = await get(`/establishments/${fixtures.venues.nulls.est_id}`, 200);
      for (const field of ["description", "openingHours", "contactPhone", "contactEmail", "operationalNotices"]) expect(nulls[field]).toBeNull();
      expect(nulls.id).toBe("9223372036854775807");
      expect(nulls).toMatchObject({ latitude: -90, longitude: 180 });
      expect(nulls.services[0]).toMatchObject({ name: null, description: null, available: false });
      expect(await get(`/establishments/${fixtures.venues.empty.est_id}`, 200)).toMatchObject({ services: [], latitude: 90, longitude: -180 });
    });
    check("Inactive and verified nonexistent identities produce indistinguishable public 404 bodies", async () => {
      const inactive = await get(`/establishments/${fixtures.venues.inactive.est_id}`, 404);
      const absent = await get("/establishments/9223372036854775806", 404);
      expect(inactive).toEqual(absent);
    });
    check("Changing only fixture active flags yields a real empty collection, then restores their state", async () => {
      try { await db.setActive(false); expect(await get("/establishments", 200)).toEqual({ items: [] }); }
      finally { await db.setActive(true); }
      expect((await get("/establishments", 200)).items.map(v => v.id)).toEqual(db.activeIds());
    });
    check("Malformed, noncanonical, out-of-range and URL-encoding inputs fail before real SQL", async () => {
      const query = vi.spyOn(api.pool, "query");
      try {
        for (const [value, code] of [["0", "out_of_range"], ["01", "invalid_format"], ["-1", "invalid_format"],
          ["+1", "invalid_format"], ["1.0", "invalid_format"], ["1e2", "invalid_format"], ["abc", "invalid_format"],
          [" 1", "invalid_format"], ["1\n", "invalid_format"], ["١", "invalid_format"],
          ["9223372036854775808", "out_of_range"], ["9999999999999999999999999", "out_of_range"]]) {
          const body = await get(`/establishments/${encodeURIComponent(value)}`, 400);
          expect(body.errors).toEqual([{ source: "path", field: "id", code, detail: expect.any(String) }]);
        }
        for (const value of ["%", "%ZZ", "%C3%28", "%FF"]) {
          expect((await get(`/establishments/${value}`, 400)).errors[0]).toMatchObject({ source: "path", field: "id", code: "invalid_format" });
        }
        expect(query).not.toHaveBeenCalled();
      } finally { query.mockRestore(); }
    });
    check("Unsupported query parameters are rejected on both endpoints, with no SQL or invented filters", async () => {
      const query = vi.spyOn(api.pool, "query");
      try {
        for (const suffix of ["?page=1", "?page=1&page=2", "?filter[name]=x", "?__proto__=x", "?flag"]) {
          for (const path of ["/establishments", `/establishments/${fixtures.venues.full.est_id}`]) {
            const body = await get(path + suffix, 400);
            expect(body.errors.length).toBeGreaterThan(0);
            expect(body.errors.every(e => e.source === "query" && e.code === "unknown_field")).toBe(true);
          }
        }
        expect(query).not.toHaveBeenCalled();
      } finally { query.mockRestore(); }
    });
  });
});
