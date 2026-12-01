import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import pino from "pino";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";
import { toOperationalInfo } from "../src/modules/establishments/establishments.mapper.js";

let logs;
beforeEach(() => {
  logs = [];
  vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
});
afterAll(async () => { await pool.end(); });

it("includes the trade name in operational information for an inactive establishment", () => {
  expect(toOperationalInfo({ est_trade_name: "Local inactivo", est_active: false }, [])).toEqual({
    tradeName: "Local inactivo", openingHours: null, contactPhone: null, contactEmail: null, operationalNotices: null, services: [],
  });
});

describe("Supertest public queries and actual Pino serialization, controlled pool only", () => {
  const maximumId = "9223372036854775807";
  const row = { est_id: maximumId, est_trade_name: "Local ficticio", est_address: "Dirección ficticia",
    est_latitude: "40.416775", est_longitude: "-3.703790", private_field: "private-row-marker" };

  it("returns descriptions and service summaries for the complete catalogue in one query", async () => {
    const description = "Primera línea.\n\nSegunda línea.";
    const query = vi.spyOn(pool, "query").mockResolvedValueOnce({ rows: [
      { ...row, est_description: description, services: [{
        esv_id: maximumId, stp_id: maximumId, stp_name: "Tipo ficticio", esv_available: false,
        esv_name: "private-row-marker",
      }] },
      { ...row, est_id: "1", est_description: null, services: [] },
    ] });
    const response = await request(app).get("/api/v1/establishments").expect(200);
    const fields = { tradeName: row.est_trade_name, address: row.est_address, latitude: 40.416775, longitude: -3.70379 };
    expect(query).toHaveBeenCalledTimes(1);
    expect(response.body).toEqual({ items: [
      { ...fields, id: maximumId, description, services: [
        { id: maximumId, type: { id: maximumId, name: "Tipo ficticio" }, available: false },
      ] },
      { ...fields, id: "1", description: null, services: [] },
    ] });
  });

  it("parameterizes both detail queries and preserves nested BIGINT strings without internal fields", async () => {
    const query = vi.spyOn(pool, "query").mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [{
      esv_id: maximumId, stp_id: maximumId, stp_name: "Tipo ficticio", esv_available: false,
      esv_name: null, esv_description: null, private_field: "private-row-marker",
    }] });
    const response = await request(app).get(`/api/v1/establishments/${maximumId}`).expect(200);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls.map(([, parameters]) => parameters)).toEqual([[maximumId, true], [maximumId]]);
    for (const [sql] of query.mock.calls) {
      expect(sql).toContain("$1"); expect(sql).not.toContain(maximumId);
    }
    expect(response.body).toMatchObject({ id: maximumId, latitude: 40.416775, longitude: -3.70379,
      services: [{ id: maximumId, type: { id: maximumId, name: "Tipo ficticio" },
        name: null, description: null, available: false }] });
    expect(JSON.stringify(response.body)).not.toContain("private-row-marker");
    const completed = logs.find(log => log.event === "http.request.completed");
    expect(completed).toMatchObject({ route: "/:id", status: 200, requestId: response.headers["x-request-id"] });
    expect(JSON.stringify(logs)).not.toContain(maximumId);
  });

  it("stops after the active-establishment lookup when no row exists", async () => {
    const query = vi.spyOn(pool, "query").mockResolvedValue({ rows: [] });
    const response = await request(app).get("/api/v1/establishments/1").expect(404);
    expect(response.body).toMatchObject({ type: "about:blank", status: 404 });
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), ["1", true]);
  });

  it("rejects invalid paths before SQL and logs only the declared route with server correlation", async () => {
    const query = vi.spyOn(pool, "query");
    const marker = "private-client-marker";
    const response = await request(app).get(`/api/v1/establishments/${marker}`).set("X-Request-ID", marker).expect(400);
    expect(query).not.toHaveBeenCalled();
    expect(response.body.errors).toEqual([{ source: "path", field: "id", code: "invalid_format", detail: expect.any(String) }]);
    expect(logs.find(log => log.event === "http.request.completed"))
      .toMatchObject({ level: 40, route: "/:id", status: 400, requestId: response.headers["x-request-id"] });
    expect(JSON.stringify(logs)).not.toContain(marker);
  });

  it("returns a technical error rather than a partial detail with invalid coordinates", async () => {
    vi.spyOn(pool, "query").mockResolvedValueOnce({ rows: [{ ...row, est_latitude: null }] }).mockResolvedValueOnce({ rows: [] });
    const response = await request(app).get(`/api/v1/establishments/${maximumId}`).expect(500);
    expect(response.body).toMatchObject({ type: "about:blank", status: 500 });
    expect(response.body).not.toHaveProperty("services");
  });

  it("does not confuse an internal URIError with invalid URL encoding", async () => {
    vi.spyOn(pool, "query").mockRejectedValue(Object.assign(new URIError("private-error-marker"), { status: 400 }));
    const response = await request(app).get("/api/v1/establishments/1").expect(500);
    expect(response.body).toMatchObject({ type: "about:blank", status: 500 });
    expect(JSON.stringify(response.body)).not.toContain("private-error-marker");
  });

  for (const [code, status] of [["42P01", 500], ["57P03", 503], ["53300", 503]]) {
    it.each(["list", "detail", "services"])(`${status} at %s preserves safe HTTP and log contracts`, async stage => {
      const marker = "private-integration-marker";
      const error = Object.assign(new Error(`SELECT ${marker}`), { code, password: marker,
        connectionString: marker, detail: marker, cause: new Error(marker) });
      const query = vi.spyOn(pool, "query").mockRejectedValue(error);
      if (stage === "services") query.mockResolvedValueOnce({ rows: [{ est_id: "1" }] });
      const path = "/api/v1/establishments" + (stage === "list" ? "" : "/1");
      const response = await request(app).get(path).set("X-Request-ID", marker).expect(status)
        .expect("Content-Type", /application\/problem\+json/u);
      expect(response.body).toMatchObject({ type: "about:blank", status, title: expect.any(String), detail: expect.any(String) });
      expect(response.body).not.toHaveProperty("items");
      expect(response.headers["x-request-id"]).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u);
      expect(JSON.stringify(response.body)).not.toContain(marker);
      expect(logs.filter(l => l.event === "http.request.failed")).toHaveLength(1);
      const failed = logs.find(l => l.event === "http.request.failed");
      expect(failed).toMatchObject({ status, err: { type: "Error", code } });
      expect(Object.keys(failed.err).sort()).toEqual(["code", "type"]);
      expect(logs.every(l => l.requestId === response.headers["x-request-id"])).toBe(true);
      expect(JSON.stringify(logs)).not.toMatch(new RegExp(`${marker}|SELECT|password|connectionString|stack`, "u"));
    });
  }
});
