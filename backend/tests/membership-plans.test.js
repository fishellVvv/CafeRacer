import session from "express-session";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "./support/test-app.js";
import { pool } from "../src/db/pool.js";

const store = new session.MemoryStore();
const app = createTestApp({ sessionStore: store });
const path = "/api/v1/membership-plans";

beforeEach(() => {
  vi.spyOn(pool, "query").mockRejectedValue(new Error("Unexpected database query"));
  vi.spyOn(pool, "connect").mockRejectedValue(new Error("Unexpected database connection"));
  for (const method of ["get", "set", "touch"]) vi.spyOn(store, method);
});
afterEach(() => {
  expect(pool.query).not.toHaveBeenCalled(); expect(pool.connect).not.toHaveBeenCalled();
  for (const method of ["get", "set", "touch"]) expect(store[method]).not.toHaveBeenCalled();
});
afterAll(async () => { await pool.end(); });

describe("R03 / API-88–89 public membership plans", () => {
  it("returns the four approved plans in order, with exact decimal strings and no session", async () => {
    for (const cookie of [null, "caferacer.sid=tampered"]) {
      const pending = request(app).get(path);
      if (cookie) pending.set("Cookie", cookie);
      const response = await pending.expect(200).expect("Content-Type", /application\/json/u);
      expect(response.body).toEqual({ items: [
        { code: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00" },
        { code: "quarterly", months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00" },
        { code: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00" },
        { code: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00" },
      ] });
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
  });

  it("rejects unsupported pagination and unknown/repeated parameters with RFC 9457", async () => {
    for (const query of ["page=1", "plan=monthly&plan=annual"]) {
      const response = await request(app).get(path + "?" + query).expect(400).expect("Content-Type", /application\/problem\+json/u);
      expect(response.body).toMatchObject({ type: "about:blank", status: 400,
        errors: [{ source: "query", field: query.startsWith("page") ? "page" : "plan", code: "unknown_field" }] });
      expect(response.body).not.toHaveProperty("items"); expect(response.headers["set-cookie"]).toBeUndefined();
    }
  });
});
