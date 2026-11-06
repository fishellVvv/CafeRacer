import assert from "node:assert/strict";
import { once } from "node:events";
import pg from "pg";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { listEstablishmentServices } from "../src/modules/establishments/get-establishment.repository.js";

// Opt-in smoke check: supply backend/.env through Node's --env-file option.
// Only existing local development data is read; no fixtures or DDL are run.
let server;
try {
  const parameters = new pg.Client().connectionParameters;
  assert(["localhost", "127.0.0.1", "::1"].includes(parameters.host));
  assert.equal(parameters.database, "caferacer_dev");
  assert.equal(parameters.user, "caferacer_app");

  const counts = async () => (await pool.query(`
    SELECT current_database() AS database, current_user AS role,
           (SELECT count(*)::int FROM public.establishments) AS establishments,
           (SELECT count(*)::int FROM public.establishments WHERE est_active) AS active,
           (SELECT count(*)::int FROM public.establishment_services) AS services,
           (SELECT count(*)::int FROM public.service_types) AS types
  `)).rows[0];
  const before = await counts();
  assert.equal(before.database, "caferacer_dev");
  assert.equal(before.role, "caferacer_app");

  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  let requests = 0;
  async function request(path, status) {
    const response = await fetch(`${base}${path}`, { headers: { Accept: "application/json" } });
    requests++;
    assert.equal(response.status, status);
    assert.match(response.headers.get("content-type"), status >= 400
      ? /^application\/problem\+json/u : /^application\/json/u);
    assert.match(response.headers.get("x-request-id"), /^[0-9a-f-]{14}4[0-9a-f-]{21}$/u);
    const body = await response.json();
    if (status >= 400) {
      assert.equal(body.type, "about:blank");
      assert.equal(body.status, status);
    }
    return body;
  }

  const list = await request("/establishments", 200);
  assert.equal(list.items.length, before.active);
  assert.deepEqual(await request("/health", 200), { status: "ok" });
  await request("/establishments/01", 400);
  await request("/establishments/9223372036854775808", 400);
  await request("/establishments/1?page=1", 400);
  await request("/establishments/%ZZ", 400);

  const { rows: absent } = await pool.query(`
    SELECT id::text FROM (VALUES (1::bigint), (9223372036854775807::bigint)) AS candidate(id)
    WHERE NOT EXISTS (SELECT 1 FROM public.establishments WHERE est_id = candidate.id)
    LIMIT 1
  `);
  if (absent.length) await request(`/establishments/${absent[0].id}`, 404);
  const { rows: inactive } = await pool.query(`
    SELECT est_id FROM public.establishments WHERE NOT est_active ORDER BY est_id LIMIT 1
  `);
  if (inactive.length) await request(`/establishments/${inactive[0].est_id}`, 404);
  if (list.items.length) {
    const detail = await request(`/establishments/${list.items[0].id}`, 200);
    assert.equal(detail.id, list.items[0].id);
    assert.equal(Object.keys(detail).length, 11);
    assert(Array.isArray(detail.services));
  }

  // Execute the service JOIN even when the public detail correctly stops at 404.
  const services = await listEstablishmentServices(absent[0]?.id ?? "9223372036854775807");
  if (absent.length) assert.deepEqual(services, []);
  const after = await counts();
  assert.deepEqual(after, before);
  console.log(JSON.stringify({
    verification: "establishments-postgres-readonly", result: "passed",
    node: process.versions.node, database: before.database, role: before.role,
    before, after, httpRequests: requests, serviceQueryExecuted: true,
    absentDetailTested: absent.length > 0, inactiveDetailTested: inactive.length > 0,
    positiveDetailTested: list.items.length > 0,
  }));
} catch (error) {
  // Driver/assertion messages and stacks may contain private configuration or rows.
  console.error(JSON.stringify({ verification: "establishments-postgres-readonly", result: "failed",
    type: error.constructor.name, code: error.code }));
  process.exitCode = 1;
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
}
