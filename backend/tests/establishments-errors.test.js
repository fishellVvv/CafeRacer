import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import pino from "pino";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";

let logs;
beforeEach(() => {
  logs = [];
  vi.spyOn(logger[pino.symbols.streamSym], "write").mockImplementation(line => logs.push(JSON.parse(line)));
});
afterAll(async () => { await pool.end(); });

describe("Supertest technical failures and actual Pino serialization, controlled pool only", () => {
  for (const [code, status] of [["42P01", 500], ["57P03", 503]]) {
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
