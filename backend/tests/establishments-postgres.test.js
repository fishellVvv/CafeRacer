import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { startPublicApi } from "./support/public-api.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-48 with isolated PostgreSQL 18", () => {
  let db, api, fixtures;

  const ids = new Set();
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); api = await startPublicApi(db.config.app);
  });
  afterAll(async () => {
    try {
      if (api) await api.close();
      if (db?.before) { await db.cleanup(); await db.verifyRestored(); }
    } finally { if (db) await db.close(); }
  });

  async function get(path, status) {
    const response = await request(api.server).get("/api/v1" + path)
      .set("Accept", "application/json").set("X-Request-ID", "untrusted-integration-marker").expect(status);
    expect(response.headers["content-type"]).toMatch(status >= 400 ? /^application\/problem\+json/u : /^application\/json/u);
    const id = response.headers["x-request-id"];
    expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u);
    expect(ids.has(id)).toBe(false); ids.add(id);
    if (status >= 400) {
      expect(response.body).toMatchObject({ type: "about:blank", status, title: expect.any(String), detail: expect.any(String) });
      expect(JSON.stringify(response.body)).not.toMatch(/SELECT|password|connectionString|stack|untrusted-integration-marker/u);
    }
    return response.body;
  }

  it("Empty persisted catalogue is 200 items [], health is preserved", async () => {
    expect(await get("/establishments", 200)).toEqual({ items: [] });
    expect(await get("/health", 200)).toEqual({ status: "ok" });
  });
  it("A failing test body still deletes only its recorded fixtures and restores all 23 tables", async () => {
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

    it("R05F02T01: principal fields, two schedules, nulls, states, coordinates and same-type services persist", async () => {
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
    it("API-09/43/44: active filter, deterministic order, complete description and compact services", async () => {
      const body = await get("/establishments", 200);
      expect(Object.keys(body)).toEqual(["items"]);
      expect(body.items.map(v => v.id)).toEqual(db.activeIds());
      for (const row of body.items) {
        expect(Object.keys(row).sort()).toEqual(["address", "description", "id", "latitude", "longitude", "services", "tradeName"]);
        expect(typeof row.id).toBe("string"); expect(Number.isFinite(row.latitude)).toBe(true);
        expect(Number.isFinite(row.longitude)).toBe(true);
        expect(Math.abs(row.latitude)).toBeLessThanOrEqual(90); expect(Math.abs(row.longitude)).toBeLessThanOrEqual(180);
      }
      const { venues, services } = fixtures;
      const full = body.items.find(v => v.id === venues.full.est_id);
      const detail = await get(`/establishments/${venues.full.est_id}`, 200);
      expect(full.description).toBe(venues.full.est_description);
      expect(full.services).toEqual(detail.services.map(({ id, type, available }) => ({ id, type, available })));
      expect(full.services.map(service => service.id))
        .toEqual([services.barLow.esv_id, services.barHigh.esv_id, services.terrace.esv_id, services.unnamed.esv_id, services.books.esv_id]);
      expect(body.items.find(v => v.id === "9223372036854775807")).toMatchObject({ description: null });
      expect(body.items.find(v => v.id === venues.empty.est_id).services).toEqual([]);
    });
    it("API-10–13/44: exact complete detail, repeated names/types, null names last, all availabilities, nested BIGINT", async () => {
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
    it("Optional fields remain explicit null; an independent establishment has services []", async () => {
      const nulls = await get(`/establishments/${fixtures.venues.nulls.est_id}`, 200);
      for (const field of ["description", "openingHours", "contactPhone", "contactEmail", "operationalNotices"]) expect(nulls[field]).toBeNull();
      expect(nulls.id).toBe("9223372036854775807");
      expect(nulls).toMatchObject({ latitude: -90, longitude: 180 });
      expect(nulls.services[0]).toMatchObject({ name: null, description: null, available: false });
      expect(await get(`/establishments/${fixtures.venues.empty.est_id}`, 200)).toMatchObject({ services: [], latitude: 90, longitude: -180 });
    });
    it("Inactive and verified nonexistent identities produce indistinguishable public 404 bodies", async () => {
      const inactive = await get(`/establishments/${fixtures.venues.inactive.est_id}`, 404);
      const absent = await get("/establishments/9223372036854775806", 404);
      expect(inactive).toEqual(absent);
    });
    it("Changing only fixture active flags yields a real empty collection, then restores their state", async () => {
      try { await db.setActive(false); expect(await get("/establishments", 200)).toEqual({ items: [] }); }
      finally { await db.setActive(true); }
      expect((await get("/establishments", 200)).items.map(v => v.id)).toEqual(db.activeIds());
    });
    it("Malformed, noncanonical, out-of-range and URL-encoding inputs fail before real SQL", async () => {
      const query = vi.spyOn(api.pool, "query");
      try {
        for (const [value, code] of [["0", "out_of_range"], ["01", "invalid_format"], ["-1", "invalid_format"],
          ["+1", "invalid_format"], ["1.0", "invalid_format"], ["1e2", "invalid_format"], ["abc", "invalid_format"], ["1/2", "invalid_format"],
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
    it("Unsupported query parameters are rejected on both endpoints, with no SQL or invented filters", async () => {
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
