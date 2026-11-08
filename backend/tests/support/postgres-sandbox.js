import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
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
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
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

  async snapshot() {
    const { rows: objects } = await this.owner.query(`SELECT c.relname FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'
      AND c.relkind IN ('r','p','v','m','f') ORDER BY c.relname`);
    const catalog = await readCatalog(this.owner, tables.map(t => t.table));
    verifyCatalog(catalog); verifyPrivileges(await readPrivileges(this.owner, tables.map(t => t.table)));
    if (catalog.sessions) await verifySessionPrivileges(this.owner);
    if (catalog.requestLimits) await verifyRequestLimitPrivileges(this.owner);
    assert.deepEqual(objects.map(r => r.relname), [...tables.map(t => t.table), "schema_migrations", ...(catalog.sessions ? ["http_sessions"] : []), ...(catalog.requestLimits ? ["request_rate_limits"] : [])].sort());
    const { rows: versions } = await this.owner.query("SELECT version FROM public.schema_migrations ORDER BY version");
    assert.deepEqual(versions, catalog.migrations);
    const data = {};
    for (const { table, key } of tables) data[table] = (await this.owner.query(`SELECT count(*)::int AS count,
      encode(sha256(convert_to(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY ${key})::text,'[]'),'UTF8')),'hex') AS sha256
      FROM public.${table} AS t`)).rows[0];
    const { rows: columns } = await this.owner.query(`SELECT c.relname,a.attname,a.attnum,
      format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attidentity,a.attacl::text,
      pg_get_expr(d.adbin,d.adrelid) AS default FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
      JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
      WHERE n.nspname='public' AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`);
    const { rows: constraints } = await this.owner.query(`SELECT c.relname,k.conname,k.contype,
      pg_get_constraintdef(k.oid) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
      JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY c.relname,k.conname`);
    const { rows: indexes } = await this.owner.query("SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname");
    const { rows: acl } = await this.owner.query(`SELECT c.relname,c.relkind,c.relacl::text,c.relowner::regrole::text AS owner
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY c.relname`);
    const { rows: sequences } = await this.owner.query("SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename");
    assert.equal(columns.filter(c => !["schema_migrations", "http_sessions", "request_rate_limits"].includes(c.relname)).length, 206);
    assert.equal(constraints.filter(c => c.contype === "f").length, 51);
    return { data, catalogueSha256: hash({ columns, constraints, indexes, versions }), aclSha256: hash(acl), sequences };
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

  async verifyRestored({ registeredUsers = false } = {}) {
    const after = await this.snapshot();
    assert.deepEqual(after.data, this.before.data, "Functional contents changed");
    assert.equal(after.catalogueSha256, this.before.catalogueSha256, "Schema or migration changed");
    assert.equal(after.aclSha256, this.before.aclSha256, "Privileges changed");
    const fixtureSequences = new Set(["establishments_est_id_seq", "credit_accounts_cac_id_seq",
      "service_types_stp_id_seq", "establishment_services_esv_id_seq"]);
    // Registration uses the real identity; cleanup must never rewind a sequence.
    if (registeredUsers) fixtureSequences.add("users_usr_id_seq");
    for (const sequence of after.sequences) {
      const previous = this.before.sequences.find(s => s.sequencename === sequence.sequencename);
      if (sequence.last_value !== previous.last_value) {
        assert(fixtureSequences.has(sequence.sequencename), "Unexpected sequence changed");
        assert(BigInt(sequence.last_value) >= BigInt(previous.last_value ?? "0"), "Sequence moved backwards");
      }
    }
    return { identity: this.identity, privileges: this.privileges, tablesChecked: 23, rowsUnchanged: true,
      catalogueUnchanged: true, privilegesUnchanged: true, dataSha256: hash(after.data),
      catalogueSha256: after.catalogueSha256, aclSha256: after.aclSha256,
      sequencesChanged: after.sequences.filter((s, i) => s.last_value !== this.before.sequences[i].last_value)
        .map(s => ({ name: s.sequencename, before: this.before.sequences.find(b => b.sequencename === s.sequencename).last_value, after: s.last_value })) };
  }

  async clearRequestLimits() {
    assert(this.before && this.locked, "An exclusively owned test sandbox is required");
    await this.owner.query("DELETE FROM public.request_rate_limits");
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    try { if (this.locked) await this.owner.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]); }
    finally { await Promise.allSettled([this.owner.end(), this.application.end()]); }
  }
}
