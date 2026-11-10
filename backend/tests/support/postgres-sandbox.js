import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { insertFixtures } from "./establishments-fixtures.js";
import { readTestTarget } from "./postgres-target.js";
import { repoPath } from "./paths.js";
import { readCatalog, verifyCatalog, readPrivileges, verifyPrivileges } from "../../db/verification.js";
import { verifySessionPrivileges } from "../../db/session-verification.js";
import { verifyRequestLimitPrivileges } from "../../db/request-limit-verification.js";

const migration = readFileSync(repoPath("backend/db/migrations/20261105195930_initial_schema.sql"), "utf8");
const tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)\s*\(\s*(\w+)\s/gu)]
  .map(m => ({ table: m[1], key: m[2] }));
const lockKey = "caferacer:I01.5:public-establishments";

export class PostgresSandbox {
  constructor() {
    this.config = readTestTarget();
    this.owner = new pg.Client(this.config.owner);
    this.application = new pg.Client(this.config.app);
  }

  async open() {
    let stage = "connection";
    let failure;
    try {
      await this.owner.connect(); await this.application.connect();
      stage = "identity";
      for (const [client, role] of [[this.owner, "caferacer_migrator"], [this.application, "caferacer_app"]]) {
        const { rows: [row] } = await client.query(`SELECT current_database() AS database,current_user AS role,
          current_setting('server_version') AS version,inet_server_port() AS port,
          host(inet_server_addr()) AS address`);
        assert.equal(row.database, "caferacer_test"); assert.equal(row.role, role);
        assert.match(row.version, /^18\./u); assert.equal(row.port, this.config.app.port);
        assert(["127.0.0.1", "::1"].includes(row.address));
        if (role === "caferacer_app") this.identity = { database: row.database, role, version: row.version,
          port: row.port, loopback: true };
      }
      stage = "exclusive-test-session";
      const { rows: [lock] } = await this.owner.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [lockKey]);
      assert(lock.acquired, "Another integration run owns this test database");
      this.locked = true;
      stage = "catalogue-and-data";
      const { rows: objects } = await this.owner.query(`SELECT c.relname FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'
      AND c.relkind IN ('r','p','v','m','f') ORDER BY c.relname`);
      const catalog = await readCatalog(this.owner, tables.map(t => t.table));
      verifyCatalog(catalog); verifyPrivileges(await readPrivileges(this.owner, tables.map(t => t.table)));
      if (catalog.sessions) await verifySessionPrivileges(this.owner);
      if (catalog.requestLimits) await verifyRequestLimitPrivileges(this.owner);
      assert.deepEqual(objects.map(r => r.relname), [...tables.map(t => t.table), "schema_migrations", ...(catalog.sessions ? ["http_sessions"] : []), ...(catalog.requestLimits ? ["request_rate_limits"] : [])].sort());
      this.technicalTables = [catalog.sessions && "http_sessions", catalog.requestLimits && "request_rate_limits"].filter(Boolean);
      for (const table of this.technicalTables) {
        assert.equal((await this.owner.query(`SELECT count(*)::int AS count FROM public.${table}`)).rows[0].count, 0, "Unexpected technical data: refusing fixtures");
      }
      this.before = await this.snapshot();
      assert.equal(tables.length, 23);
      assert(Object.values(this.before.data).every(row => row.count === 0), "Unexpected data: refusing fixtures");
      stage = "application-privileges";
      const { rows: [rights] } = await this.application.query(`SELECT
        has_schema_privilege(current_user,'public','CREATE') AS create_schema,
        has_table_privilege(current_user,'public.schema_migrations','SELECT') AS read_migrations,
        (SELECT bool_and(has_table_privilege(current_user,c.oid,'SELECT')) FROM pg_class c
          JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1)) AS read_functional`,
      [tables.map(t => t.table)]);
      assert.deepEqual(rights, { create_schema: false, read_migrations: false, read_functional: true });
      this.privileges = rights;
    } catch (error) {
      await this.close();
      const code = /^(?:[0-9A-Z_]+)$/u.test(error.code ?? "") ? error.code : error.constructor.name;
      // Translate to safe metadata; retaining the original driver error would retain private details.
      failure = { stage, code };
    }
    if (failure) throw new Error(`Test preflight failed at ${failure.stage} (${failure.code}); no fixtures authorized. Private details omitted.`,
      { cause: failure });
    return this;
  }

  async snapshot(tablesWithRows = []) {
    assert(tablesWithRows.every(table => tables.some(t => t.table === table)), "Unknown snapshot table");
    const data = {};
    for (const { table, key } of tables) {
      data[table] = (await this.owner.query(`SELECT count(*)::int AS count FROM public.${table}`)).rows[0];
      if (tablesWithRows.includes(table)) data[table].rows = (await this.owner.query(`SELECT * FROM public.${table} ORDER BY ${key}`)).rows;
    }
    return { data };
  }

  async load() {
    assert(this.before && !this.fixtures, "Preflight required and fixtures must not already exist");
    await this.owner.query("BEGIN");
    try {
      await this.owner.query("LOCK TABLE public.establishments,public.service_types,public.establishment_services,public.credit_accounts IN SHARE ROW EXCLUSIVE MODE");
      for (const { table } of tables) assert.equal((await this.owner.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n, 0);
      const fixtures = await insertFixtures(this.owner, "I01.5 " + randomUUID());
      // Capture IDs before COMMIT, so finally can compensate even for an uncertain commit response.
      this.fixtures = fixtures;
      await this.owner.query("COMMIT");
      return fixtures;
    } catch (error) {
      await this.owner.query("ROLLBACK");
      throw error;
    }
  }

  async setActive(active) {
    assert(this.fixtures);
    const { rowCount } = await this.owner.query(`UPDATE public.establishments SET est_active=$1
      WHERE est_id=ANY($2::bigint[]) AND est_trade_name LIKE $3`,
    [active, this.activeIds(), this.fixtures.marker + "%"]);
    assert.equal(rowCount, 5);
  }

  activeIds() {
    const v = this.fixtures.venues;
    return [v.tieA.est_id, v.tieB.est_id, v.full.est_id, v.nulls.est_id, v.empty.est_id];
  }

  async cleanup() {
    if (!this.fixtures) return;
    await this.owner.query("ROLLBACK");
    await this.owner.query("BEGIN");
    try {
      await this.owner.query("LOCK TABLE public.establishments,public.service_types,public.establishment_services,public.credit_accounts IN SHARE ROW EXCLUSIVE MODE");
      const { ids, marker } = this.fixtures;
      const { rows } = await this.owner.query("SELECT est_id FROM public.establishments WHERE est_id=ANY($1::bigint[]) AND est_trade_name LIKE $2", [ids.establishments, marker + "%"]);
      // A rolled-back setup has no rows; otherwise prove ownership before deleting any fixture.
      assert(rows.length === 0 || rows.length === ids.establishments.length, "Fixture ownership changed");
      for (const [table, key] of [["establishment_services", "esv_id"], ["credit_accounts", "cac_id"],
        ["establishments", "est_id"], ["service_types", "stp_id"]]) {
        await this.owner.query(`DELETE FROM public.${table} WHERE ${key}=ANY($1::bigint[])`, [ids[table]]);
      }
      await this.owner.query("COMMIT"); this.fixtures = undefined;
    } catch (error) { await this.owner.query("ROLLBACK"); throw error; }
  }

  async verifyRestored() {
    const after = await this.snapshot();
    assert.deepEqual(after.data, this.before.data, "Functional contents changed");
    for (const table of this.technicalTables) {
      assert.equal((await this.owner.query(`SELECT count(*)::int AS count FROM public.${table}`)).rows[0].count, 0, "Unexpected technical rows remain");
    }
    return { rowsUnchanged: true };
  }

  async clearRequestLimits({ ips = ["127.0.0.1", "::1"], emails = [], actorIds = [] } = {}) {
    assert(this.before && this.locked && !this.closed, "An exclusively owned test sandbox is required");
    await this.owner.query(`DELETE FROM public.request_rate_limits WHERE
      (counter IN ('registration_success_ip','registration_failure_ip','login_failure_ip','recipient_lookup_ip') AND subject IN
        (SELECT sha256(convert_to(regexp_replace(host(ip::inet),'^::ffff:',''),'UTF8')) FROM unnest($1::text[]) ip))
      OR (counter='login_failure_email' AND subject IN
        (SELECT sha256(convert_to(lower(btrim(email)),'UTF8')) FROM unnest($2::text[]) email))
      OR (counter='recipient_lookup_actor' AND subject IN
        (SELECT sha256(convert_to(actor,'UTF8')) FROM unnest($3::text[]) actor))`, [ips, emails.map(email => email.trim()), actorIds]);
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    await this.application.query("ROLLBACK").catch(() => {});
    await this.owner.query("ROLLBACK").catch(() => {});
    try { if (this.locked) await this.owner.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]); }
    finally {
      const closed = await Promise.allSettled([this.owner.end(), this.application.end()]);
      assert(closed.every(result => result.status === "fulfilled"), "Could not close the test connections");
    }
  }
}
