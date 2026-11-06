import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { logger } from "../src/logging/logger.js";

// These HTTP checks use controlled rows/errors, never a PostgreSQL connection.
test("public establishments HTTP contract with a controlled pool", async (t) => {
  const calls = [];
  const logs = [];
  let respond = () => { throw new Error("Unexpected query"); };
  t.mock.method(pool, "query", async (sql, values) => {
    calls.push({ sql, values });
    return { rows: await respond(sql, values) };
  });
  t.mock.method(logger, "child", (context) => Object.fromEntries(
    ["info", "warn", "error"].map((level) => [level, (record) => {
      logs.push({ ...context, level, ...record });
    }]),
  ));

  const server = app.listen(0, "127.0.0.1");
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const requestIds = new Set();
  const maximumId = "9223372036854775807";
  const row = {
    est_id: maximumId, est_trade_name: "Local ficticio", est_address: "Dirección ficticia",
    est_latitude: "40.416775", est_longitude: "-3.703790",
    est_description: "Descripción", est_opening_hours: "Horario descriptivo",
    est_contact_phone: "+34910000000", est_contact_email: "demo@example.com",
    est_operational_notices: "Aviso", est_active: true, private_field: "not public",
  };
  const service = {
    esv_id: maximumId, stp_id: maximumId, stp_name: "Tipo ficticio",
    esv_name: "Servicio", esv_description: "Descripción", esv_available: true,
    esv_est_id: maximumId,
  };
  const detailKeys = ["id", "tradeName", "address", "latitude", "longitude", "description",
    "openingHours", "contactPhone", "contactEmail", "operationalNotices", "services"].sort();

  async function request(path, status) {
    const response = await fetch(`${base}${path}`, {
      headers: { Accept: "application/json", "X-Request-ID": "untrusted-client-id" },
    });
    assert.equal(response.status, status);
    assert.match(response.headers.get("content-type"), status >= 400
      ? /^application\/problem\+json/u : /^application\/json/u);
    const requestId = response.headers.get("x-request-id");
    assert.match(requestId, /^[0-9a-f-]{14}4[0-9a-f-]{21}$/u);
    assert(!requestIds.has(requestId));
    requestIds.add(requestId);
    const body = await response.json();
    if (status >= 400) {
      assert.equal(body.type, "about:blank");
      assert.equal(body.status, status);
      assert.equal(typeof body.title, "string");
      assert.equal(typeof body.detail, "string");
      assert(!JSON.stringify(body).includes("private-failure-marker"));
    }
    return body;
  }

  const invalidIds = [
    ["0", "out_of_range"], ["00", "invalid_format"], ["01", "invalid_format"],
    ["-1", "invalid_format"], ["+1", "invalid_format"], ["1.0", "invalid_format"],
    ["1e2", "invalid_format"], ["abc", "invalid_format"], [" 1", "invalid_format"],
    ["1 ", "invalid_format"], ["1\n", "invalid_format"], ["1\0", "invalid_format"],
    ["١", "invalid_format"], ["１", "invalid_format"], ["1/2", "invalid_format"],
    ["1' OR 1=1", "invalid_format"], ["9223372036854775808", "out_of_range"],
    ["9999999999999999999999999999999999999999", "out_of_range"],
  ];
  for (const [id, code] of invalidIds) {
    await t.test(`rejects identifier ${JSON.stringify(id)} before SQL`, async () => {
      const count = calls.length;
      const body = await request(`/establishments/${encodeURIComponent(id)}`, 400);
      assert.equal(calls.length, count);
      assert.deepEqual(body.errors.map(({ source, field, code }) => ({ source, field, code })),
        [{ source: "path", field: "id", code }]);
      assert.deepEqual(Object.keys(body.errors[0]).sort(), ["code", "detail", "field", "source"]);
    });
  }

  for (const path of ["%", "%ZZ", "%C3%28", "%FF"]) {
    await t.test(`rejects malformed URL encoding ${path} before SQL`, async () => {
      const count = calls.length;
      const body = await request(`/establishments/${path}`, 400);
      assert.equal(body.errors[0].source, "path");
      assert.equal(body.errors[0].field, "id");
      assert.equal(body.errors[0].code, "invalid_format");
      assert.equal(calls.length, count);
    });
  }

  const queries = ["page=1", "page=1&page=2", "__proto__=x", "constructor=x",
    "filter[name]=x", "%70age=1", "=value", "flag",
    Array.from({ length: 1100 }, (_, i) => `q${i}=x`).join("&")];
  for (const [index, query] of queries.entries()) {
    await t.test(`rejects unsupported query ${index + 1} on list and detail`, async () => {
      const count = calls.length;
      for (const path of ["/establishments", "/establishments/1"]) {
        const body = await request(`${path}?${query}`, 400);
        assert(body.errors.length > 0);
        assert(body.errors.every((issue) => issue.source === "query" &&
          issue.code === "unknown_field" && typeof issue.field === "string"));
      }
      assert.equal(calls.length, count);
    });
  }

  await t.test("returns exactly the public detail and all service availabilities", async () => {
    const count = calls.length;
    respond = (sql, values) => {
      assert.deepEqual(values, [maximumId]);
      if (sql.includes("FROM public.establishments")) {
        assert.match(sql, /WHERE est_id = \$1 AND est_active = true/u);
        return [row];
      }
      assert.match(sql, /JOIN public.service_types/u);
      assert.match(sql, /WHERE esv.esv_est_id = \$1/u);
      assert.match(sql, /ORDER BY lower\(stp.stp_name\) ASC, esv.esv_name ASC NULLS LAST, esv.esv_id ASC/u);
      assert(!sql.includes("esv_available ="));
      return [service, { ...service, esv_id: "2", esv_name: null,
        esv_description: null, esv_available: false }];
    };
    const body = await request(`/establishments/${maximumId}`, 200);
    assert.equal(calls.length - count, 2);
    assert.deepEqual(Object.keys(body).sort(), detailKeys);
    assert.deepEqual(body, {
      id: maximumId, tradeName: row.est_trade_name, address: row.est_address,
      latitude: 40.416775, longitude: -3.70379, description: row.est_description,
      openingHours: row.est_opening_hours, contactPhone: row.est_contact_phone,
      contactEmail: row.est_contact_email, operationalNotices: row.est_operational_notices,
      services: [
        { id: maximumId, type: { id: maximumId, name: service.stp_name }, name: "Servicio",
          description: "Descripción", available: true },
        { id: "2", type: { id: maximumId, name: service.stp_name }, name: null,
          description: null, available: false },
      ],
    });
    // Row order above is supplied by the double, not sorted by PostgreSQL.
  });

  await t.test("preserves all five optional nulls and an empty services array", async () => {
    respond = (sql, values) => {
      assert.deepEqual(values, ["1"]);
      return sql.includes("FROM public.establishments") ? [{ ...row, est_id: "1",
        est_description: null, est_opening_hours: null, est_contact_phone: null,
        est_contact_email: null, est_operational_notices: null }] : [];
    };
    const body = await request("/establishments/1", 200);
    assert.deepEqual(Object.keys(body).sort(), detailKeys);
    for (const field of ["description", "openingHours", "contactPhone", "contactEmail", "operationalNotices"]) {
      assert.equal(body[field], null);
    }
    assert.deepEqual(body.services, []);
  });

  await t.test("uses the same 404 for both empty active-row lookups, without reading services", async () => {
    respond = () => [];
    const count = calls.length;
    const first = await request("/establishments/90", 404);
    const second = await request("/establishments/99", 404);
    assert.deepEqual(first, second);
    assert.equal(calls.length - count, 2);
    assert(calls.slice(count).every(({ sql }) => sql.includes("FROM public.establishments")));
    // This verifies the controller's common absence path, not persisted inactive rows.
  });

  for (const stage of ["establishment", "services"]) {
    for (const [code, status] of [["53300", 503], ["57P03", 503], ["42P01", 500],
      ["28P01", 500], ["ECONNREFUSED", 500], ["ETIMEDOUT", 500], [undefined, 500]]) {
      await t.test(`${stage} failure ${code ?? "unexpected"} returns ${status}`, async () => {
        respond = (sql) => {
          if (stage === "services" && sql.includes("FROM public.establishments")) return [row];
          throw Object.assign(new Error("private-failure-marker SELECT secret"), { code });
        };
        const start = logs.length;
        await request("/establishments/1", status);
        assert.equal(logs.slice(start).filter((record) => record.event === "http.request.failed").length, 1);
      });
    }
  }

  await t.test("invalid coordinates fail instead of exposing a partial detail", async () => {
    respond = (sql) => sql.includes("FROM public.establishments")
      ? [{ ...row, est_latitude: null }] : [];
    await request("/establishments/1", 500);
  });

  await t.test("an internal URIError is not treated as a path decoding rejection", async () => {
    respond = () => { throw Object.assign(new URIError("private-failure-marker"), { status: 400 }); };
    await request("/establishments/1", 500);
  });

  await t.test("keeps the list and health contracts", async () => {
    respond = () => [row];
    const list = await request("/establishments", 200);
    assert.deepEqual(Object.keys(list), ["items"]);
    assert.deepEqual(Object.keys(list.items[0]).sort(), ["address", "id", "latitude", "longitude", "tradeName"]);
    respond = () => [];
    assert.deepEqual(await request("/establishments", 200), { items: [] });
    assert.deepEqual(await request("/health", 200), { status: "ok" });
  });

  await t.test("logs declared route patterns instead of identifier values", () => {
    const completions = logs.filter((record) => record.event === "http.request.completed");
    assert.equal(completions.length, requestIds.size);
    assert(completions.every((record) => requestIds.has(record.requestId)));
    assert(completions.filter((record) => record.status === 400).every((record) => record.level === "warn"));
    assert(completions.some((record) => record.route === "/:id"));
    assert(completions.every((record) => !JSON.stringify(record).includes(maximumId)));
  });
  t.diagnostic(`${requestIds.size} HTTP requests; controlled pool only, no PostgreSQL connection`);
});
