import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { resolveBinary } from 'dbmate';
import { resultFile, writeResult, runCli } from '../../db/evidence.js';
import { verificationSources, verifyCatalog, verifySource, readCatalog, readPrivileges, verifyPrivileges } from '../../db/verification.js';
import { migrationVersions, verifySessionPrivileges } from '../../db/session-verification.js';
import { requestLimitVersion, verifyRequestLimitPrivileges } from '../../db/request-limit-verification.js';

async function main() {
  // Deliberately limited to the disposable, local I00.2 test database.
  // Run from any directory: node backend/tests/db/initial-schema-validation.js <stage>
  // Stages: preflight, migrate, verify, test, down, rebuild, cycle. No database creation/drop.
  const backend = fileURLToPath(new URL('../../', import.meta.url));
  const migrationFile = new URL('../../db/migrations/20261105195930_initial_schema.sql', import.meta.url);
  const evidenceFile = resultFile('initial-schema-validation');
  const sql = readFileSync(migrationFile, 'utf8');
  const version = '20261105195930';
  const tables = [...sql.matchAll(/CREATE TABLE public\.(\w+) \(/g)].map(m => m[1]);
  assert.equal(tables.length, 23);
  assert.ok(!/^-- migrate:(?:up|down).*transaction\s*:\s*false/im.test(sql));
  const env = parseEnv(readFileSync(new URL('../../.env.dbmate.test', import.meta.url), 'utf8'));
  const url = new URL(env.DATABASE_URL);
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
  assert.equal(decodeURIComponent(url.pathname), '/caferacer_test', 'Refusing another database');
  assert.equal(decodeURIComponent(url.username), 'caferacer_migrator');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  assert.ok([...url.searchParams.keys()].every(k => k === 'sslmode'), 'Unexpected connection options');
  const client = new pg.Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  assert.equal(client.connectionParameters.database, 'caferacer_test');
  assert.equal(client.connectionParameters.user, 'caferacer_migrator');
  verifySource('migration', sql);
  const stage = process.argv[2];
  assert.ok(['preflight', 'migrate', 'verify', 'test', 'down', 'rebuild', 'cycle'].includes(stage));
  const result = { verificationSources: verificationSources(), stage, startedAt: new Date().toISOString(), migrationSha256: createHash('sha256').update(sql).digest('hex'),
    harnessSha256: createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex') };
  const q = async (text, values) => (await client.query(text, values)).rows;
  const identifier = s => { assert.match(s, /^[a-z_][a-z_0-9]*$/); return `"${s}"`; };

  async function identity() {
    const [row] = await q(`SELECT current_database() AS database, current_user AS role,
      current_setting('server_version') AS version, inet_server_port() AS port,
      current_setting('search_path') AS search_path, pg_encoding_to_char(encoding) AS encoding,
      datcollate AS collation, pg_get_userbyid(datdba) AS database_owner
      FROM pg_database WHERE datname=current_database()`);
    assert.equal(row.database, 'caferacer_test');
    assert.equal(row.role, 'caferacer_migrator');
    assert.match(row.version, /^18\./);
    return row;
  }

  async function relations() {
    return q(`SELECT n.nspname AS schema, c.relname AS name, c.relkind AS kind
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname NOT IN ('pg_catalog','information_schema')
        AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%' ORDER BY 1,2`);
  }

  async function requireEmptyFunctionalData() {
    const found = await relations();
    const actual = found.filter(r => ['r', 'p', 'v', 'm', 'f'].includes(r.kind));
    assert.deepEqual(actual.map(r => `${r.schema}.${r.name}`).sort(),
      [...tables, 'schema_migrations', ...(actual.some(t => t.name === 'http_sessions') ? ['http_sessions'] : []), ...(actual.some(t => t.name === 'request_rate_limits') ? ['request_rate_limits'] : [])].map(t => `public.${t}`).sort(), 'Unexpected tables/views');
    const counts = {};
    for (const table of tables) {
      counts[table] = Number((await q(`SELECT count(*) AS n FROM public.${identifier(table)}`))[0].n);
      assert.equal(counts[table], 0, `Refusing to proceed: ${table} contains data`);
    }
    assert.deepEqual(await q('SELECT version FROM public.schema_migrations ORDER BY version'), actual.some(t => t.name === 'request_rate_limits') ? [...migrationVersions, { version: requestLimitVersion }] : actual.some(t => t.name === 'http_sessions') ? migrationVersions : [{ version }]);
    return counts;
  }

  function dbmate(command) {
    const childEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(PG|DBMATE|DATABASE_URL)/i.test(k)));
    childEnv.CAFERACER_I002_TEST_URL = env.DATABASE_URL;
    const args = ['--env', 'CAFERACER_I002_TEST_URL', '--env-file', '.env.dbmate.test',
      '--migrations-dir', './db/migrations', '--migrations-table', 'public.schema_migrations',
      '--no-dump-schema', '--migration-lock', '--migration-lock-timeout', '10s', command];
    const schema = new URL('../../db/schema.sql', import.meta.url);
    const schemaHash = () => existsSync(schema) ? createHash('sha256').update(readFileSync(schema)).digest('hex') : null;
    const before = schemaHash();
    const child = spawnSync(resolveBinary(), args, { cwd: backend, env: childEnv, encoding: 'utf8', timeout: 30000 });
    const redact = value => String(value ?? '').replaceAll(env.DATABASE_URL, '[REDACTED_URL]')
      .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED_URL]')
      .replaceAll(decodeURIComponent(url.password) || '[NO_PASSWORD_TO_REDACT]', '[REDACTED_PASSWORD]');
    const entry = { command: `dbmate ${args.join(' ')}`, status: child.status,
      output: redact(child.stdout) + redact(child.stderr), transactions: 'Dbmate default; no transaction:false', schemaDump: false };
    result.dbmate = entry;
    (result.dbmateCommands ??= []).push(entry);
    assert.equal(schemaHash(), before, 'Unexpected schema.sql modification');
    assert.equal(child.status, 0, 'Dbmate failed; see sanitized evidence');
    return entry;
  }

  async function catalog() {
    const columns = await q(`SELECT c.relname AS table_name, a.attname AS column_name,
      format_type(a.atttypid,a.atttypmod) AS type, a.attnotnull AS not_null,
      a.attidentity AS identity, pg_get_expr(d.adbin,d.adrelid) AS default_value
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
      LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
      WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname,a.attnum`, [tables]);
    const constraints = await q(`SELECT c.relname AS table_name, con.conname AS name, con.contype AS kind,
      con.convalidated AS validated, con.conenforced AS enforced, con.condeferrable AS deferrable, con.condeferred AS deferred,
      con.confdeltype AS on_delete, con.confupdtype AS on_update,
      pg_get_constraintdef(con.oid,true) AS definition,
      ARRAY(SELECT a.attname::text FROM unnest(con.conkey) WITH ORDINALITY k(id,ord)
        JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=k.id ORDER BY k.ord) AS columns
      FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname,con.conname`, [tables]);
    const indexes = await q(`SELECT t.relname AS table_name, i.relname AS name, am.amname AS method,
      x.indisunique AS unique, x.indisvalid AS valid, x.indisready AS ready,
      pg_get_indexdef(i.oid) AS definition, pg_get_expr(x.indpred,x.indrelid) AS predicate
      FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid JOIN pg_class t ON t.oid=x.indrelid
      JOIN pg_namespace n ON n.oid=t.relnamespace JOIN pg_am am ON am.oid=i.relam
      WHERE n.nspname='public' AND t.relname=ANY($1) ORDER BY t.relname,i.relname`, [tables]);
    // Retain the actual catalogue in the current report even if a later assertion fails.
    result.catalog = { columns, constraints, indexes };
    const counts = { tables: new Set(columns.map(c => c.table_name)).size, columns: columns.length,
      primaryKeys: constraints.filter(c => c.kind === 'p').length,
      foreignKeys: constraints.filter(c => c.kind === 'f').length,
      checks: constraints.filter(c => c.kind === 'c').length,
      uniqueConstraints: constraints.filter(c => c.kind === 'u').length,
      exclusions: constraints.filter(c => c.kind === 'x').length, indexes: indexes.length,
      identities: columns.filter(c => c.identity === 'a').length,
      defaults: columns.filter(c => c.default_value !== null).length };
    assert.deepEqual(counts, { tables: 23, columns: 206, primaryKeys: 23, foreignKeys: 51,
      checks: 152, uniqueConstraints: 16, exclusions: 2, indexes: 79, identities: 23, defaults: 4 });
    for (const column of columns) {
      const match = new RegExp(`^    ${column.column_name} (BIGINT|INTEGER|BOOLEAN|TEXT|DATE|TIMESTAMPTZ|UUID|JSONB|NUMERIC(?:\\(\\d+,\\d+\\))?)([^\\n]*)`, 'm').exec(sql);
      assert.ok(match, `Missing DDL column ${column.column_name}`);
      const type = { BIGINT: 'bigint', INTEGER: 'integer', BOOLEAN: 'boolean', TEXT: 'text', DATE: 'date',
        TIMESTAMPTZ: 'timestamp with time zone', UUID: 'uuid', JSONB: 'jsonb' }[match[1]] ?? match[1].toLowerCase();
      assert.equal(column.type, type, column.column_name);
      assert.equal(column.not_null, /NOT NULL|PRIMARY KEY/.test(match[2]), column.column_name);
    }
    for (const con of constraints.filter(c => c.kind !== 'n')) {
      assert.equal(con.validated, true, con.name);
      assert.equal(con.enforced, true, con.name);
      assert.equal(con.deferrable, false, con.name);
      assert.equal(con.deferred, false, con.name);
      if (con.kind === 'p') assert.deepEqual(con.columns,
        [columns.find(c => c.table_name === con.table_name && c.identity === 'a').column_name]);
      if (con.kind === 'u') {
        const match = new RegExp(`CONSTRAINT ${con.name} UNIQUE \\(([^)]+)\\)`).exec(sql);
        assert.ok(match, con.name);
        assert.deepEqual(con.columns, match[1].split(',').map(c => c.trim()), con.name);
      }
      if (con.kind === 'f') {
        assert.equal(con.on_delete, 'a'); assert.equal(con.on_update, 'a');
        const m = new RegExp(`CONSTRAINT ${con.name} FOREIGN KEY \\((\\w+)\\)\\s+REFERENCES public\\.(\\w+) \\((\\w+)\\)`).exec(sql);
        assert.ok(m, con.name);
        assert.equal(con.definition, `FOREIGN KEY (${m[1]}) REFERENCES ${m[2]}(${m[3]})`, con.name);
      }
      if (['c', 'u', 'x'].includes(con.kind)) assert.ok(sql.includes(`CONSTRAINT ${con.name} `), con.name);
    }
    const expectedDefaults = { usr_active: 'true', mrq_status: "'pending'::text", cac_balance: '0', mpr_publication_status: "'draft'::text" };
    assert.deepEqual(Object.fromEntries(columns.filter(c => c.default_value !== null).map(c => [c.column_name, c.default_value])), expectedDefaults);
    for (const index of indexes) { assert.equal(index.valid, true); assert.equal(index.ready, true); }
    const explicitIndexes = [...sql.matchAll(/CREATE (UNIQUE )?INDEX (\w+)/g)];
    assert.equal(explicitIndexes.length, 38);
    for (const match of explicitIndexes) {
      const actual = indexes.find(i => i.name === match[2]);
      assert.ok(actual, match[2]); assert.equal(actual.unique, Boolean(match[1]));
      const expected = new RegExp(`CREATE (?:UNIQUE )?INDEX ${match[2]}\\s+ON public\\.\\w+[\\s\\S]*?;`).exec(sql)[0];
      // Ignore deparser-only parentheses and implicit text casts; retain keys, order and predicates.
      const canonical = text => text.replace(/::text\b/gi, '').replace(/\bUSING btree\b/gi, '')
        .replace(/[();\s]/g, '').toLowerCase();
      assert.equal(canonical(actual.definition), canonical(expected), match[2]);
    }
    assert.equal(indexes.filter(i => i.method === 'gist').length, 2);
    assert.equal(constraints.find(c => c.name === 'mpe_no_overlap')?.definition,
      "EXCLUDE USING gist (mpe_mbr_id WITH =, daterange(mpe_start_date, mpe_end_date, '[)'::text) WITH &&)");
    assert.equal(constraints.find(c => c.name === 'pbl_no_active_overlap')?.definition,
      "EXCLUDE USING gist (pbl_est_id WITH =, tstzrange(pbl_starts_at, pbl_ends_at, '[)'::text) WITH &&) WHERE (pbl_cancelled = false)");
    const migrations = await q('SELECT version FROM public.schema_migrations ORDER BY version');
    const { sessions, requestLimits } = await readCatalog(client, tables);
    assert.deepEqual(migrations, requestLimits ? [...migrationVersions, { version: requestLimitVersion }] : sessions ? migrationVersions : [{ version }]);
    const extensions = await q(`SELECT e.extname AS name,e.extversion AS version,n.nspname AS schema
      FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE extname='btree_gist'`);
    assert.deepEqual(extensions, [{ name: 'btree_gist', version: '1.8', schema: 'public' }]);
    const appPrivileges = await q(`SELECT c.relname AS table_name,
      pg_get_userbyid(c.relowner) AS owner, pg_has_role('caferacer_app',c.relowner,'USAGE') AS app_is_owner_or_inherits,
      pg_has_role('caferacer_app',c.relowner,'SET') AS app_can_set_owner_role,
      has_table_privilege('caferacer_app',c.oid,'SELECT') AS select,
      has_table_privilege('caferacer_app',c.oid,'INSERT') AS insert,
      has_table_privilege('caferacer_app',c.oid,'UPDATE') AS update,
      has_table_privilege('caferacer_app',c.oid,'DELETE') AS delete,
      has_table_privilege('caferacer_app',c.oid,'TRUNCATE') AS truncate
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname`, [tables]);
    const appSequencePrivileges = await q(`SELECT c.relname AS sequence_name,
      has_sequence_privilege('caferacer_app',c.oid,'USAGE') AS usage,
      has_sequence_privilege('caferacer_app',c.oid,'SELECT') AS select,
      has_sequence_privilege('caferacer_app',c.oid,'UPDATE') AS update
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind='S' ORDER BY c.relname`);
    Object.assign(result.catalog, { counts, migrations, extensions, sessions, requestLimits });
    verifyCatalog({ columns, constraints, indexes, migrations, extensions, sessions, requestLimits });
    return { counts, columns, constraints, indexes, migrations, extensions, sessions, requestLimits, appPrivileges, appSequencePrivileges,
      appRoleSettable: (await q(`SELECT pg_has_role(current_user,'caferacer_app','SET') AS allowed`))[0].allowed };
  }

  async function runTests() {
    await requireEmptyFunctionalData();
    const manifest = await catalog();
    const cases = [];
    const fixtures = {};
    const ids = {};
    const instant = '2030-01-01T10:00:00Z';
    const start = '2030-03-01T12:00:00Z';
    const end = '2030-03-01T13:00:00Z';
    const registration = '2030-02-01T00:00:00Z';
    const uuid = '01234567-89ab-4def-8123-456789abcdef';
    const pk = table => manifest.columns.find(c => c.table_name === table && c.identity === 'a').column_name;
    async function insert(table, values, overriding = false) {
      const entries = Object.entries(values);
      return (await q(`INSERT INTO public.${identifier(table)} (${entries.map(([k]) => identifier(k)).join(',')})
        ${overriding ? 'OVERRIDING SYSTEM VALUE' : ''} VALUES (${entries.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, entries.map(([, v]) => v)))[0];
    }
    async function seed(table, values) {
      const row = await insert(table, values);
      ids[table] = row[pk(table)];
      fixtures[table] = { ...values, [pk(table)]: ids[table] };
    }
    async function update(table, changes) {
      const entries = Object.entries(changes);
      const rows = await q(`UPDATE public.${identifier(table)} SET ${entries.map(([k], i) => `${identifier(k)}=$${i + 1}`).join(',')}
        WHERE ${identifier(pk(table))}=$${entries.length + 1} RETURNING *`, [...entries.map(([, v]) => v), ids[table]]);
      assert.equal(rows.length, 1, `Fixture missing: ${table}`);
      return rows;
    }
    async function check(name, action, expected = null) {
      await client.query('SAVEPOINT validation_case');
      let actual = null;
      let constraint = null;
      let failure;
      try { await action(); } catch (error) {
        if (error instanceof assert.AssertionError || !error.code) failure = error;
        else { actual = error.code; constraint = error.constraint ?? null; }
      } finally {
        await client.query('ROLLBACK TO SAVEPOINT validation_case');
        await client.query('RELEASE SAVEPOINT validation_case');
      }
      const passed = !failure && (Array.isArray(expected) ? expected.includes(actual) : actual === expected);
      cases.push({ name, expected, actual, constraint, passed, ...(failure ? { harnessError: failure.message } : {}) });
      if (!passed) result.testFailures = cases.filter(c => !c.passed);
    }
    const changed = (table, fields) => () => update(table, fields);
    await client.query('BEGIN');
    await client.query("SET LOCAL TIME ZONE 'Europe/Madrid'");
    try {
      await seed('establishments', { est_trade_name: 'Fixture', est_address: 'Fixture', est_active: false,
        est_latitude: 40, est_longitude: -3 });
      await seed('service_types', { stp_name: 'Café' });
      await seed('files', { fil_file_kind: 'image', fil_storage_locator: 'fixture/image', fil_original_name: 'fixture.png',
        fil_mime_type: 'image/png', fil_size_bytes: 0, fil_width: 1, fil_height: 1 });
      await seed('merchandise_products', { mpr_publication_status: 'published', mpr_name: 'Fixture', mpr_description: 'Fixture',
        mpr_category: 'other', mpr_price_eur: '1.00' });
      await seed('users', { usr_name: 'Fixture', usr_last_name: 'Fixture', usr_phone: 'fixture', usr_email: 'fixture@example.invalid',
        usr_password_hash: 'fixture-not-a-real-hash', usr_administrative_role: 'establishment_manager', usr_est_managed_id: ids.establishments });
      await seed('memberships', { mbr_usr_id: ids.users });
      const confirmedRequest = { mrq_usr_id: ids.users, mrq_plan: 'monthly', mrq_status: 'confirmed', mrq_requested_at: instant,
        mrq_confirmed_at: instant, mrq_usr_confirmed_by_id: ids.users, mrq_conditions_version: 1, mrq_accepted_version: 1,
        mrq_conditions_updated_at: instant, mrq_accepted_at: instant, mrq_reference_date: '2030-01-10', mrq_plan_months: 1,
        mrq_plan_price_eur: '10.00', mrq_monthly_price_eur: '10.00', mrq_end_date: '2030-02-01',
        mrq_estimated_amount_eur: '1.00', mrq_confirmed_amount_eur: '2.00' };
      await seed('membership_requests', confirmedRequest);
      await seed('membership_periods', { mpe_mbr_id: ids.memberships, mpe_mrq_id: ids.membership_requests, mpe_plan: 'monthly',
        mpe_start_date: '2030-01-01', mpe_end_date: '2030-02-01' });
      await seed('establishment_services', { esv_est_id: ids.establishments, esv_stp_id: ids.service_types, esv_available: true });
      await seed('credit_accounts', { cac_usr_id: ids.users });
      await seed('routes', { rte_name: 'Fixture', rte_difficulty: 'easy', rte_route_type: 'circular', rte_publication_status: 'unpublished',
        rte_est_origin_id: ids.establishments, rte_est_responsible_id: ids.establishments, rte_fil_gpx_id: ids.files });
      await seed('route_points', { rpt_rte_id: ids.routes, rpt_sort_order: 0, rpt_point_role: 'departure', rpt_latitude: 40, rpt_longitude: -3,
        rpt_est_id: ids.establishments });
      await seed('events', { evt_est_id: ids.establishments, evt_title: 'Fixture', evt_description: 'Fixture', evt_starts_at: start,
        evt_expected_end_at: end, evt_access_mode: 'registered_users', evt_publication_status: 'published', evt_cancelled: false,
        evt_capacity: 2, evt_credit_cost: 0, evt_registration_starts_at: registration, evt_registration_ends_at: start });
      await seed('organized_rides', { ord_est_id: ids.establishments, ord_rte_id: ids.routes, ord_title: 'Fixture', ord_meeting_point: 'Fixture',
        ord_starts_at: start, ord_expected_end_at: end, ord_capacity: 2, ord_credit_cost: 0, ord_registration_starts_at: registration,
        ord_registration_ends_at: start, ord_publication_status: 'published', ord_cancelled: false });
      await seed('parking_blocks', { pbl_est_id: ids.establishments, pbl_starts_at: start, pbl_ends_at: end,
        pbl_capacity: 2, pbl_credit_cost: 0, pbl_cancelled: false });
      await seed('reservations', { rsv_usr_id: ids.users, rsv_evt_id: ids.events, rsv_est_historical_id: ids.establishments,
        rsv_confirmed_at: instant, rsv_status: 'confirmed', rsv_credits_spent: 1 });
      await seed('credit_movements', { cmv_cac_id: ids.credit_accounts, cmv_occurred_at: instant, cmv_operation_type: 'reservation_consumption',
        cmv_direction: 'debit', cmv_concept: 'Fixture', cmv_amount: 1, cmv_origin: 'system', cmv_rsv_id: ids.reservations, cmv_balance_after: 0 });
      await seed('operation_records', { orc_occurred_at: instant, orc_operation_type: 'create', orc_origin: 'human',
        orc_usr_responsible_id: ids.users, orc_est_id: ids.establishments });
      const images = [ ['establishment_images', 'esi', 'est', 'establishments'], ['route_images', 'rti', 'rte', 'routes'],
        ['event_images', 'evi', 'evt', 'events'], ['organized_ride_images', 'ori', 'ord', 'organized_rides'],
        ['merchandise_product_images', 'mpi', 'mpr', 'merchandise_products'] ];
      for (const [table, prefix, resource, parent] of images) {
        await seed(table, { [`${prefix}_${resource}_id`]: ids[parent], [`${prefix}_fil_id`]: ids.files,
          [`${prefix}_is_primary`]: true, [`${prefix}_sort_order`]: 0 });
      }
      const copy = table => { const { [pk(table)]: omitted, ...rest } = fixtures[table]; void omitted; return rest; };
      const secondFile = await insert('files', { ...copy('files'), fil_storage_locator: 'fixture/second' });
      const secondUser = await insert('users', { ...copy('users'), usr_email: 'fixture2@example.invalid' });
      const secondEst = await insert('establishments', copy('establishments'));
      const secondMembership = await insert('memberships', { mbr_usr_id: secondUser.usr_id });
      const secondRequest = await insert('membership_requests', confirmedRequest);
      await insert('reservations', { ...copy('reservations'), rsv_evt_id: null, rsv_pbl_id: ids.parking_blocks,
        rsv_usr_id: secondUser.usr_id });
      await insert('operation_records', { ...copy('operation_records'), orc_est_id: null, orc_cmv_id: ids.credit_movements,
        orc_operation_type: 'credit_decrease' });
      result.fixtureTables = tables.length;

      const conditionalNulls = new Set(['est_latitude', 'est_longitude', 'mpr_name', 'mpr_description', 'mpr_category', 'mpr_price_eur',
        'usr_administrative_role', 'mrq_confirmed_at', 'mrq_usr_confirmed_by_id', 'mrq_accepted_version', 'mrq_accepted_at',
        'mrq_reference_date', 'mrq_end_date', 'mrq_confirmed_amount_eur', 'cac_usr_id', 'rte_est_origin_id',
        'evt_capacity', 'evt_credit_cost', 'evt_registration_starts_at', 'evt_registration_ends_at', 'rsv_evt_id',
        'cmv_rsv_id', 'orc_usr_responsible_id', 'orc_est_id']);
      for (const column of manifest.columns) {
        const { table_name: table, column_name: name } = column;
        await check(`null/${name}`, column.identity === 'a' ? () => insert(table, { ...fixtures[table], [name]: null }, true)
          : changed(table, { [name]: null }), column.not_null ? '23502' : conditionalNulls.has(name) ? '23514' : null);
        if (column.type === 'text') {
          await check(`empty/${name}`, changed(table, { [name]: '' }), '23514');
          await check(`blank/${name}`, changed(table, { [name]: ' \t\r\n' }), '23514');
        }
        if (['date', 'timestamp with time zone'].includes(column.type)) {
          for (const value of ['infinity', '-infinity']) await check(`finite/${name}/${value}`, changed(table, { [name]: value }), ['23514', '22000']);
        }
      }
      for (const table of tables) {
        await check(`pk/duplicate/${table}`, () => insert(table, fixtures[table], true), '23505');
        await check(`identity/explicit/${table}`, () => insert(table, { [pk(table)]: 900000 }), '428C9');
      }

      const badId = '9223372036854775000';
      const principalColumns = ['usr', 'mbr', 'est', 'rte', 'evt', 'ord', 'pbl', 'mpr', 'rsv', 'cmv'].map(p => `orc_${p}_id`);
      function principal(column, value) { return { ...Object.fromEntries(principalColumns.map(c => [c, null])), [column]: value }; }
      const auditOperation = { orc_usr_id: 'set_role', orc_mbr_id: 'confirm_membership', orc_est_id: 'create', orc_rte_id: 'create',
        orc_evt_id: 'create', orc_ord_id: 'create', orc_pbl_id: 'create', orc_mpr_id: 'create', orc_rsv_id: 'cancel', orc_cmv_id: 'credit_increase' };
      const reservationResource = column => ({ rsv_evt_id: null, rsv_ord_id: null, rsv_pbl_id: null, [column]: badId });
      const movement = (type, extra = {}) => ({ cmv_operation_type: type, cmv_direction: type === 'reservation_consumption' || type === 'admin_decrease' ? 'debit' : 'credit',
        cmv_origin: ['admin_increase', 'admin_decrease', 'promotional_transfer'].includes(type) ? 'human' : 'system',
        cmv_usr_responsible_id: ['admin_increase', 'admin_decrease', 'promotional_transfer'].includes(type) ? ids.users : null,
        cmv_rsv_id: null, cmv_cmv_original_consumption_id: null, cmv_transfer_operation_id: null, cmv_mpe_id: null,
        cmv_allocation_month: null, cmv_reason_type: null, cmv_comment: null,
        ...(type.startsWith('admin_') ? { cmv_reason_type: 'correction', cmv_comment: 'Fixture' } : {}), ...extra });
      for (const con of manifest.constraints.filter(c => c.kind === 'f')) {
        const column = con.columns[0];
        let patch = { [column]: badId };
        if (con.table_name === 'credit_accounts') patch = { cac_usr_id: null, cac_est_id: null, ...patch };
        if (con.table_name === 'routes' && column === 'rte_est_origin_id') patch.rte_est_responsible_id = null;
        if (con.table_name === 'routes' && column === 'rte_est_responsible_id') patch.rte_est_origin_id = badId;
        if (con.table_name === 'reservations' && ['rsv_evt_id', 'rsv_ord_id', 'rsv_pbl_id'].includes(column)) patch = reservationResource(column);
        if (column === 'rsv_usr_cancelled_by_id') Object.assign(patch, { rsv_status: 'cancelled', rsv_cancelled_at: instant, rsv_cancellation_origin: 'administrative' });
        if (con.table_name === 'credit_movements') {
          if (column === 'cmv_usr_responsible_id') Object.assign(patch, { cmv_origin: 'human' });
          if (column === 'cmv_cmv_original_consumption_id') patch = movement('reservation_refund', { cmv_rsv_id: ids.reservations, [column]: badId });
          if (column === 'cmv_mpe_id') patch = movement('membership_allocation', { cmv_allocation_month: '2030-01-01', [column]: badId });
        }
        if (principalColumns.includes(column)) patch = { ...principal(column, badId), orc_operation_type: auditOperation[column] };
        await check(`fk/missing/${con.name}`, changed(con.table_name, patch), '23503');
      }
      for (const table of ['establishments', 'users', 'memberships', 'membership_requests', 'routes', 'events', 'organized_rides',
        'parking_blocks', 'reservations', 'credit_accounts', 'credit_movements', 'service_types', 'files', 'merchandise_products']) {
        await check(`fk/no-action-delete/${table}`, () => q(`DELETE FROM public.${identifier(table)} WHERE ${identifier(pk(table))}=$1`, [ids[table]]), '23503');
        await check(`fk/no-action-update/${table}`, () => q(`UPDATE public.${identifier(table)} SET ${identifier(pk(table))}=DEFAULT
          WHERE ${identifier(pk(table))}=$1`, [ids[table]]), '23503');
      }

      // Row implications: NULL must never accidentally satisfy a mandatory condition.
      await check('user/null-role-with-establishment', changed('users', { usr_administrative_role: null }), '23514');
      await check('user/general-admin-with-establishment', changed('users', { usr_administrative_role: 'general_administrator' }), '23514');
      await check('user/manager-without-establishment', changed('users', { usr_est_managed_id: null }));
      await check('user/no-role-no-establishment', changed('users', { usr_est_managed_id: null, usr_administrative_role: null }));
      await check('user/shared-establishment', () => insert('users', { ...copy('users'), usr_email: 'third@example.invalid' }));
      await check('est/active-with-coordinates', changed('establishments', { est_active: true }));
      await check('est/inactive-no-coordinates', changed('establishments', { est_latitude: null, est_longitude: null }));
      await check('est/active-no-coordinates', changed('establishments', { est_active: true, est_latitude: null, est_longitude: null }), '23514');
      for (const [column, good, bad] of [['est_latitude', [-90, 90], [-90.000001, 90.000001]],
        ['est_longitude', [-180, 180], [-180.000001, 180.000001]], ['rpt_latitude', [-90, 90], [-90.000001, 90.000001]],
        ['rpt_longitude', [-180, 180], [-180.000001, 180.000001]], ['rte_offroad_percentage', [0, 100], [-0.01, 100.01]]]) {
        const table = manifest.columns.find(c => c.column_name === column).table_name;
        for (const v of good) await check(`range/valid/${column}/${v}`, changed(table, { [column]: v }));
        for (const v of [...bad, 'NaN']) await check(`range/invalid/${column}/${v}`, changed(table, { [column]: v }), '23514');
      }
      for (const column of manifest.columns.filter(c => c.type.startsWith('numeric'))) {
        for (const v of ['NaN', 'Infinity', '-Infinity']) await check(`numeric/special/${column.column_name}/${v}`,
          changed(column.table_name, { [column.column_name]: v }), column.type.includes('(') && v.includes('Infinity') ? '22003' : '23514');
      }
      const positive = ['fil_width', 'fil_height', 'rte_estimated_duration', 'ord_capacity', 'pbl_capacity', 'cmv_amount', 'mrq_conditions_version'];
      const nonnegative = ['fil_size_bytes', 'cac_balance', 'ord_credit_cost', 'pbl_credit_cost', 'rsv_credits_spent', 'cmv_balance_after',
        ...images.map(([, prefix]) => `${prefix}_sort_order`)];
      for (const name of [...positive, ...nonnegative]) {
        const table = manifest.columns.find(c => c.column_name === name).table_name;
        await check(`range/negative/${name}`, changed(table, { [name]: -1 }), '23514');
        await check(`range/zero/${name}`, changed(table, { [name]: 0 }), positive.includes(name) ? '23514' : null);
      }
      await check('numeric/rounds-scale-two', async () => {
        const [row] = await update('merchandise_products', { mpr_price_eur: '1.005' });
        assert.equal(row.mpr_price_eur, '1.01');
      });
      await check('numeric/precision-overflow', changed('merchandise_products', { mpr_price_eur: '10000000000.00' }), '22003');
      await check('credits/integer-overflow', changed('credit_accounts', { cac_balance: '2147483648' }), '22003');
      await check('account/no-owner', changed('credit_accounts', { cac_usr_id: null }), '23514');
      await check('account/two-owners', changed('credit_accounts', { cac_est_id: ids.establishments }), '23514');
      await check('account/duplicate-owner', () => insert('credit_accounts', { cac_usr_id: ids.users }), '23505');
      await check('account/nulls-distinct', async () => {
        await insert('credit_accounts', { cac_est_id: ids.establishments });
        await insert('credit_accounts', { cac_est_id: secondEst.est_id });
        await insert('credit_accounts', { cac_usr_id: secondUser.usr_id });
      });
      await check('account/duplicate-establishment', async () => {
        await insert('credit_accounts', { cac_est_id: ids.establishments });
        await insert('credit_accounts', { cac_est_id: ids.establishments });
      }, '23505');
      await check('membership/unique-user', () => insert('memberships', { mbr_usr_id: ids.users }), '23505');
      await check('files/unique-locator', () => insert('files', copy('files')), '23505');
      await check('files/independent-optional-dimensions', changed('files', { fil_width: null }));
      await check('services/shared-type-and-name', () => insert('establishment_services', copy('establishment_services')));
      await check('defaults/user-active', async () => { assert.equal((await insert('users', { ...copy('users'), usr_email: 'default@example.invalid' })).usr_active, true); });
      await check('defaults/account-zero', async () => { assert.equal((await insert('credit_accounts', { cac_est_id: ids.establishments })).cac_balance, 0); });
      await check('defaults/product-draft', async () => {
        assert.equal((await q('INSERT INTO public.merchandise_products DEFAULT VALUES RETURNING mpr_publication_status'))[0].mpr_publication_status, 'draft');
      });
      const pending = { mrq_usr_id: ids.users, mrq_plan: 'monthly', mrq_requested_at: instant, mrq_conditions_version: 1,
        mrq_plan_months: 1, mrq_plan_price_eur: '10.00', mrq_monthly_price_eur: '10.00' };
      await check('defaults/request-pending', async () => { assert.equal((await insert('membership_requests', pending)).mrq_status, 'pending'); });
      await check('request/one-pending-per-user', async () => { await insert('membership_requests', pending); await insert('membership_requests', pending); }, '23505');
      await check('request/multiple-confirmed-history', () => insert('membership_requests', confirmedRequest));
      for (const [plan, months] of Object.entries({ monthly: 1, quarterly: 3, semiannual: 6, annual: 12 })) {
        await check(`request/plan/${plan}`, changed('membership_requests', { mrq_plan: plan, mrq_plan_months: months, mrq_plan_price_eur: String(months * 10) }));
        await check(`period/plan/${plan}`, changed('membership_periods', { mpe_plan: plan }));
      }
      await check('request/incorrect-duration', changed('membership_requests', { mrq_plan_months: 2, mrq_plan_price_eur: '20.00' }), '23514');
      await check('request/tariff-incoherent', changed('membership_requests', { mrq_plan_price_eur: '9.99' }), '23514');
      await check('request/accepted-version-future', changed('membership_requests', { mrq_accepted_version: 2 }), '23514');
      await check('request/accepted-version-zero', changed('membership_requests', { mrq_accepted_version: 0 }), '23514');
      await check('request/confirmed-stale-acceptance', changed('membership_requests', { mrq_conditions_version: 2 }), '23514');
      const pendingPatch = { mrq_status: 'pending', mrq_confirmed_at: null, mrq_usr_confirmed_by_id: null, mrq_confirmed_amount_eur: null };
      await check('request/pending-stale-acceptance', changed('membership_requests', { ...pendingPatch, mrq_conditions_version: 2 }));
      await check('request/pending-no-acceptance', changed('membership_requests', { ...pendingPatch, mrq_accepted_version: null, mrq_accepted_at: null }));
      await check('request/pending-confirmation-forbidden', changed('membership_requests', { mrq_status: 'pending' }), '23514');
      await check('request/acceptance-before-recalculation', changed('membership_requests', { mrq_conditions_updated_at: '2030-01-01T11:00Z' }), '23514');
      await check('request/confirmation-before-request', changed('membership_requests', { mrq_requested_at: '2030-01-01T11:00Z' }), '23514');
      await check('request/confirmation-before-acceptance', changed('membership_requests', { mrq_confirmed_at: '2030-01-01T09:59Z' }), '23514');
      await check('request/end-not-month-start', changed('membership_requests', { mrq_end_date: '2030-02-02' }), '23514');
      await check('request/end-not-after-reference', changed('membership_requests', { mrq_reference_date: '2030-02-01' }), '23514');
      for (const column of ['mrq_plan_price_eur', 'mrq_monthly_price_eur']) await check(`request/positive/${column}`, changed('membership_requests', { [column]: 0 }), '23514');
      for (const column of ['mrq_estimated_amount_eur', 'mrq_confirmed_amount_eur']) {
        await check(`request/zero/${column}`, changed('membership_requests', { [column]: 0 }));
        await check(`request/negative/${column}`, changed('membership_requests', { [column]: -1 }), '23514');
      }

      const period = { mpe_mbr_id: ids.memberships, mpe_mrq_id: secondRequest.mrq_id, mpe_plan: 'monthly', mpe_start_date: '2030-02-01', mpe_end_date: '2030-03-01' };
      await check('period/adjacent-half-open', () => insert('membership_periods', period));
      await check('period/overlap', () => insert('membership_periods', { ...period, mpe_start_date: '2030-01-31' }), '23P01');
      await check('period/overlap-different-member', () => insert('membership_periods', { ...period, mpe_mbr_id: secondMembership.mbr_id, mpe_start_date: '2030-01-01' }));
      await check('period/unique-request', () => insert('membership_periods', { ...period, mpe_mrq_id: ids.membership_requests }), '23505');
      await check('period/empty', changed('membership_periods', { mpe_start_date: '2030-02-01' }), '23514');
      await check('period/inverted', changed('membership_periods', { mpe_start_date: '2030-03-01' }), ['23514', '22000']);
      await check('period/end-first-day', changed('membership_periods', { mpe_end_date: '2030-02-02' }), '23514');
      const parking = copy('parking_blocks');
      await check('parking/adjacent-half-open', () => insert('parking_blocks', { ...parking, pbl_starts_at: end, pbl_ends_at: '2030-03-01T14:00Z' }));
      await check('parking/overlap', () => insert('parking_blocks', parking), '23P01');
      await check('parking/overlap-different-establishment', () => insert('parking_blocks', { ...parking, pbl_est_id: secondEst.est_id }));
      await check('parking/cancelled-overlap', () => insert('parking_blocks', { ...parking, pbl_cancelled: true }));
      await check('parking/reactivation-conflict', async () => {
        const row = await insert('parking_blocks', { ...parking, pbl_cancelled: true });
        await q('UPDATE public.parking_blocks SET pbl_cancelled=false WHERE pbl_id=$1', [row.pbl_id]);
      }, '23P01');
      await check('parking/update-into-overlap', async () => {
        const row = await insert('parking_blocks', { ...parking, pbl_starts_at: end, pbl_ends_at: '2030-03-01T14:00Z' });
        await q('UPDATE public.parking_blocks SET pbl_starts_at=$1 WHERE pbl_id=$2', [start, row.pbl_id]);
      }, '23P01');
      for (const [table, prefix, endColumn] of [['events', 'evt', 'evt_expected_end_at'], ['organized_rides', 'ord', 'ord_expected_end_at'], ['parking_blocks', 'pbl', 'pbl_ends_at']]) {
        await check(`time/empty/${table}`, changed(table, { [endColumn]: start }), '23514');
        await check(`time/inverted/${table}`, changed(table, { [endColumn]: instant }), ['23514', '22000']);
        if (table !== 'parking_blocks') {
          await check(`registration/end-equals-start/${table}`, changed(table, { [`${prefix}_registration_ends_at`]: start }));
          await check(`registration/end-after-start/${table}`, changed(table, { [`${prefix}_registration_ends_at`]: end }), '23514');
          await check(`registration/empty/${table}`, changed(table, { [`${prefix}_registration_starts_at`]: start }), '23514');
        }
      }
      const noEventFields = { evt_capacity: null, evt_credit_cost: null, evt_registration_starts_at: null, evt_registration_ends_at: null };
      await check('event/informational-no-reservations', changed('events', { ...noEventFields, evt_access_mode: 'informational' }));
      await check('event/informational-reservation-data-forbidden', changed('events', { evt_access_mode: 'informational' }), '23514');
      await check('event/registered-missing-all-reservation-data', changed('events', noEventFields), '23514');
      await check('event/active-members', changed('events', { evt_access_mode: 'active_members' }));
      await check('event/capacity-zero', changed('events', { evt_capacity: 0 }), '23514');
      await check('event/credit-cost-negative', changed('events', { evt_credit_cost: -1 }), '23514');
      await check('route/local-responsible-without-origin', changed('routes', { rte_est_origin_id: null }), '23514');
      await check('route/responsible-different-origin', changed('routes', { rte_est_responsible_id: secondEst.est_id }), '23514');
      for (const status of ['published', 'withdrawn']) {
        await check(`route/${status}-local-forbidden`, changed('routes', { rte_publication_status: status }), '23514');
        await check(`route/${status}-central`, changed('routes', { rte_publication_status: status, rte_est_responsible_id: null }));
      }
      await check('route/unpublished-central', changed('routes', { rte_est_responsible_id: null }));
      await check('route/shared-gpx', () => insert('routes', copy('routes')));
      const point = { ...copy('route_points'), rpt_sort_order: 1, rpt_point_role: 'intermediate' };
      await check('point/duplicate-position', () => insert('route_points', { ...point, rpt_sort_order: 0 }), '23505');
      await check('point/duplicate-departure', () => insert('route_points', { ...point, rpt_point_role: 'departure' }), '23505');
      await check('point/duplicate-arrival', async () => {
        await insert('route_points', { ...point, rpt_point_role: 'arrival' });
        await insert('route_points', { ...point, rpt_sort_order: 2, rpt_point_role: 'arrival' });
      }, '23505');
      await check('point/same-coordinates-allowed', () => insert('route_points', { ...point, rpt_point_role: 'arrival' }));
      await check('point/negative-order-allowed', () => insert('route_points', { ...point, rpt_sort_order: -1 }));
      for (const status of ['unpublished', 'published', 'withdrawn']) for (const table of ['events', 'organized_rides']) {
        const prefix = table === 'events' ? 'evt' : 'ord';
        await check(`publication/cancel-independent/${table}/${status}`, changed(table, { [`${prefix}_publication_status`]: status, [`${prefix}_cancelled`]: true }));
      }

      const cancelled = { rsv_status: 'cancelled', rsv_cancelled_at: instant, rsv_cancellation_origin: 'user', rsv_usr_cancelled_by_id: ids.users };
      await check('reservation/cancel-user', changed('reservations', cancelled));
      await check('reservation/cancel-wrong-user', changed('reservations', { ...cancelled, rsv_usr_cancelled_by_id: secondUser.usr_id }), '23514');
      for (const origin of ['user', 'administrative', 'resource_cancellation', 'account_deactivation']) {
        const automated = origin === 'resource_cancellation' || origin === 'account_deactivation';
        await check(`reservation/origin/${origin}`, changed('reservations', { ...cancelled, rsv_cancellation_origin: origin,
          rsv_usr_cancelled_by_id: automated ? null : ids.users }));
        await check(`reservation/origin-wrong-actor/${origin}`, changed('reservations', { ...cancelled, rsv_cancellation_origin: origin,
          rsv_usr_cancelled_by_id: automated ? ids.users : null }), '23514');
      }
      await check('reservation/cancel-before-confirmation', changed('reservations', { ...cancelled, rsv_cancelled_at: '2030-01-01T09:59Z' }), '23514');
      for (const field of ['rsv_cancelled_at', 'rsv_cancellation_origin', 'rsv_usr_cancelled_by_id', 'rsv_cancellation_reason']) {
        await check(`reservation/confirmed-forbids/${field}`, changed('reservations', { [field]: field.endsWith('_at') ? instant : field.endsWith('_id') ? ids.users : field.endsWith('origin') ? 'user' : 'Fixture' }), '23514');
      }
      for (const [column, id] of [['rsv_evt_id', ids.events], ['rsv_ord_id', ids.organized_rides], ['rsv_pbl_id', ids.parking_blocks]]) {
        const values = { ...copy('reservations'), rsv_evt_id: null, rsv_ord_id: null, rsv_pbl_id: null, [column]: id };
        await check(`reservation/unique-confirmed/${column}`, async () => {
          if (column !== 'rsv_evt_id') await insert('reservations', values);
          await insert('reservations', values);
        }, '23505');
        await check(`reservation/cancelled-history-and-new/${column}`, async () => {
          if (column === 'rsv_evt_id') await update('reservations', cancelled);
          await insert('reservations', { ...values, ...cancelled });
          await insert('reservations', values);
        });
      }
      await check('reservation/no-resource', changed('reservations', { rsv_evt_id: null }), '23514');
      await check('reservation/two-resources', changed('reservations', { rsv_ord_id: ids.organized_rides }), '23514');
      for (const status of ['draft', 'published', 'withdrawn']) await check(`product/status/${status}`, changed('merchandise_products', { mpr_publication_status: status }));
      for (const category of ['clothing', 'accessories', 'complements', 'other']) await check(`product/category/${category}`, changed('merchandise_products', { mpr_category: category }));
      await check('product/incomplete-draft', changed('merchandise_products', { mpr_publication_status: 'draft', mpr_name: null, mpr_description: null, mpr_category: null, mpr_price_eur: null }));
      await check('product/zero-price', changed('merchandise_products', { mpr_price_eur: 0 }), '23514');
      for (const [table, prefix] of images) {
        const values = copy(table);
        await check(`image/file-unique/${table}`, () => insert(table, { ...values, [`${prefix}_sort_order`]: 1, [`${prefix}_is_primary`]: false }), '23505');
        await check(`image/position-unique/${table}`, () => insert(table, { ...values, [`${prefix}_fil_id`]: secondFile.fil_id, [`${prefix}_is_primary`]: false }), '23505');
        await check(`image/primary-unique/${table}`, () => insert(table, { ...values, [`${prefix}_fil_id`]: secondFile.fil_id, [`${prefix}_sort_order`]: 1 }), '23505');
        await check(`image/secondary/${table}`, () => insert(table, { ...values, [`${prefix}_fil_id`]: secondFile.fil_id, [`${prefix}_sort_order`]: 1, [`${prefix}_is_primary`]: false }));
      }

      const variants = {
        membership_allocation: movement('membership_allocation', { cmv_mpe_id: ids.membership_periods, cmv_allocation_month: '2030-01-01' }),
        admin_increase: movement('admin_increase'), admin_decrease: movement('admin_decrease'),
        promotional_transfer: movement('promotional_transfer', { cmv_transfer_operation_id: uuid }),
        reservation_consumption: movement('reservation_consumption', { cmv_rsv_id: ids.reservations }),
        reservation_refund: movement('reservation_refund', { cmv_rsv_id: ids.reservations, cmv_cmv_original_consumption_id: ids.credit_movements }),
      };
      const references = ['cmv_rsv_id', 'cmv_cmv_original_consumption_id', 'cmv_transfer_operation_id', 'cmv_mpe_id', 'cmv_allocation_month'];
      const referenceValues = { cmv_rsv_id: ids.reservations, cmv_cmv_original_consumption_id: ids.credit_movements,
        cmv_transfer_operation_id: uuid, cmv_mpe_id: ids.membership_periods, cmv_allocation_month: '2030-01-01' };
      for (const [type, patch] of Object.entries(variants)) {
        await check(`movement/type/${type}`, changed('credit_movements', patch), type === 'reservation_refund' ? '23514' : null);
        // A refund must be a new row referencing the original consumption, never that row itself.
        if (type === 'reservation_refund') await check('movement/refund-new-row', () => insert('credit_movements', { ...copy('credit_movements'), ...patch }));
        for (const direction of ['credit', 'debit']) await check(`movement/direction/${type}/${direction}`, async () => {
          if (type === 'reservation_refund') await insert('credit_movements', { ...copy('credit_movements'), ...patch, cmv_direction: direction });
          else await update('credit_movements', { ...patch, cmv_direction: direction });
        }, type === 'promotional_transfer' || patch.cmv_direction === direction ? null : '23514');
        for (const reference of references) {
          const value = patch[reference] === null ? referenceValues[reference] : null;
          await check(`movement/reference/${type}/${reference}`, async () => {
            const values = { ...patch, [reference]: value };
            if (type === 'reservation_refund') await insert('credit_movements', { ...copy('credit_movements'), ...values });
            else await update('credit_movements', values);
          }, '23514');
        }
      }
      for (const type of ['admin_increase', 'admin_decrease']) {
        for (const field of ['cmv_reason_type', 'cmv_comment', 'cmv_usr_responsible_id']) await check(`movement/admin-requires/${type}/${field}`,
          changed('credit_movements', { ...variants[type], [field]: null }), '23514');
        for (const reason of ['correction', 'promotion', 'other']) await check(`movement/reason/${type}/${reason}`, changed('credit_movements', { ...variants[type], cmv_reason_type: reason }));
        await check(`movement/admin-not-system/${type}`, changed('credit_movements', { ...variants[type], cmv_origin: 'system', cmv_usr_responsible_id: null }), '23514');
      }
      await check('movement/system-with-actor', changed('credit_movements', { cmv_usr_responsible_id: ids.users }), '23514');
      await check('movement/human-without-actor', changed('credit_movements', { cmv_origin: 'human' }), '23514');
      await check('movement/human-with-actor', changed('credit_movements', { cmv_origin: 'human', cmv_usr_responsible_id: ids.users }));
      await check('movement/month-day-one', changed('credit_movements', { ...variants.membership_allocation, cmv_allocation_month: '2030-01-02' }), '23514');
      await check('movement/multiple-month-allocations', async () => {
        const values = { ...copy('credit_movements'), ...variants.membership_allocation };
        await insert('credit_movements', values); await insert('credit_movements', values);
      });
      for (const invalid of ['01234567-89ab-1def-8123-456789abcdef', '01234567-89ab-4def-0123-456789abcdef', '01234567-89ab-4def-c123-456789abcdef']) {
        await check(`uuid/not-rfc-v4/${invalid.slice(14, 24)}`, changed('credit_movements', { ...variants.promotional_transfer, cmv_transfer_operation_id: invalid }), '23514');
      }
      await check('uuid/invalid-format', changed('credit_movements', { ...variants.promotional_transfer, cmv_transfer_operation_id: 'invalid' }), '22P02');
      await check('movement/one-consumption', () => insert('credit_movements', copy('credit_movements')), '23505');
      await check('movement/one-refund', async () => {
        const values = { ...copy('credit_movements'), ...variants.reservation_refund };
        await insert('credit_movements', values); await insert('credit_movements', values);
      }, '23505');
      await check('movement/one-refund-per-original', async () => {
        const reservation = await insert('reservations', { ...copy('reservations'), rsv_evt_id: null, rsv_ord_id: ids.organized_rides });
        await insert('credit_movements', { ...copy('credit_movements'), ...variants.reservation_refund });
        await insert('credit_movements', { ...copy('credit_movements'), ...variants.reservation_refund, cmv_rsv_id: reservation.rsv_id });
      }, '23505');
      await check('movement/transfer-pair', async () => {
        for (const direction of ['debit', 'credit']) await insert('credit_movements', { ...copy('credit_movements'), ...variants.promotional_transfer, cmv_direction: direction });
      });
      await check('movement/transfer-duplicate-direction', async () => {
        const values = { ...copy('credit_movements'), ...variants.promotional_transfer };
        await insert('credit_movements', values); await insert('credit_movements', values);
      }, '23505');

      const principalIds = { orc_usr_id: ids.users, orc_mbr_id: ids.memberships, orc_est_id: ids.establishments, orc_rte_id: ids.routes,
        orc_evt_id: ids.events, orc_ord_id: ids.organized_rides, orc_pbl_id: ids.parking_blocks, orc_mpr_id: ids.merchandise_products,
        orc_rsv_id: ids.reservations, orc_cmv_id: ids.credit_movements };
      const operationPrincipals = { create: ['est', 'rte', 'evt', 'ord', 'pbl', 'mpr'], update: ['est', 'rte', 'evt', 'ord', 'pbl', 'mpr'],
        activate: ['usr', 'est'], deactivate: ['usr', 'est'], set_role: ['usr'], clear_role: ['usr'], set_manager: ['usr'], clear_manager: ['usr'],
        confirm_membership: ['mbr'], publish: ['rte', 'evt', 'ord', 'mpr'], withdraw: ['rte', 'evt', 'ord', 'mpr'],
        cancel: ['evt', 'ord', 'pbl', 'rsv'], credit_increase: ['cmv'], credit_decrease: ['cmv'], promotional_transfer: ['cmv'] };
      for (const [operation, resources] of Object.entries(operationPrincipals)) for (const column of principalColumns) {
        await check(`audit/principal/${operation}/${column}`, changed('operation_records', { orc_operation_type: operation, ...principal(column, principalIds[column]) }),
          resources.includes(column.slice(4, -3)) ? null : '23514');
      }
      await check('audit/no-principal', changed('operation_records', { orc_est_id: null }), '23514');
      await check('audit/two-principals', changed('operation_records', { orc_rte_id: ids.routes }), '23514');
      await check('audit/system-origin', changed('operation_records', { orc_origin: 'system', orc_usr_responsible_id: null, orc_system_origin: 'fixture_job' }));
      await check('audit/system-missing-name', changed('operation_records', { orc_origin: 'system', orc_usr_responsible_id: null }), '23514');
      await check('audit/human-forbids-system-name', changed('operation_records', { orc_system_origin: 'fixture_job' }), '23514');
      await check('audit/system-forbids-actor', changed('operation_records', { orc_origin: 'system', orc_system_origin: 'fixture_job' }), '23514');
      for (const column of ['orc_previous_values', 'orc_new_values']) {
        for (const value of ['{}', '{"state":"fixture"}']) await check(`audit/json-object/${column}/${value}`, changed('operation_records', { [column]: value }));
        for (const value of ['null', '[]', '[{}]', 'true', '1', '"fixture"']) await check(`audit/json-nonobject/${column}/${value}`, changed('operation_records', { [column]: value }), '23514');
      }

      // Observe the actual Windows collation, without adding Unicode equivalences to the model.
      result.textComparisons = await q(String.raw`SELECT a,b,lower(btrim(a))=lower(btrim(b)) AS normalized_equal,
        a ~ '^[[:space:]]|[[:space:]]$' AS a_outer_whitespace
        FROM (VALUES ('CAFÉ','café'),('Ñ','ñ'),('café','cafe'),(U&'caf\00E9',U&'cafe\0301'),
        ('a b','a  b'),(U&'\00A0x','x'),(U&'\2003x','x')) v(a,b)`);
      for (const [table, column] of [['users', 'usr_email'], ['service_types', 'stp_name']]) {
        const base = table === 'users' ? 'fixture@example.invalid' : 'Café';
        await check(`text/case-unique/${column}`, () => insert(table, { ...copy(table), [column]: base.toUpperCase() }), '23505');
        for (const space of [' ', '\t', '\n', '\r', '\u00a0', '\u2003']) for (const side of ['left', 'right']) {
          await check(`text/outer-${JSON.stringify(space)}-${side}/${column}`, changed(table, { [column]: side === 'left' ? space + base : base + space }), '23514');
        }
        await check(`text/internal-space-distinct/${column}`, () => insert(table, { ...copy(table), [column]: 'fixture  value' }));
      }
      await check('text/unicode-case-unique-email', async () => {
        await insert('users', { ...copy('users'), usr_email: 'ÑÁ@example.invalid' });
        await insert('users', { ...copy('users'), usr_email: 'ñá@example.invalid' });
      }, '23505');
      await check('text/accents-remain-distinct', () => insert('service_types', { stp_name: 'Cafe' }));
      await check('text/canonical-forms-remain-distinct', () => insert('service_types', { stp_name: 'Cafe\u0301' }));
      await check('text/internal-spaces-not-collapsed', async () => {
        await insert('service_types', { stp_name: 'one two' });
        await insert('service_types', { stp_name: 'one  two' });
      });
      await check('text/internal-newline-allowed', changed('events', { evt_description: 'first\nsecond' }));
      result.calendarObservations = await q(`SELECT
        ('2030-03-31T00:30Z'::timestamptz AT TIME ZONE 'Europe/Madrid')::text AS before_dst,
        ('2030-03-31T01:30Z'::timestamptz AT TIME ZONE 'Europe/Madrid')::text AS after_dst,
        ('2030-03-01T13:00+01'::timestamptz='2030-03-01T12:00Z'::timestamptz) AS same_instant`);
    } finally {
      await client.query('ROLLBACK');
    }
    const rowCountsAfter = await requireEmptyFunctionalData();
    const summary = { total: cases.length, passed: cases.filter(c => c.passed).length,
      failed: cases.filter(c => !c.passed).length, foreignKeyRejections: cases.filter(c => c.name.startsWith('fk/missing/')).length,
      nullCases: cases.filter(c => c.name.startsWith('null/')).length,
      auditMatrixCases: cases.filter(c => c.name.startsWith('audit/principal/')).length };
    result.tests = { summary, cases, isolation: 'BEGIN; SAVEPOINT per case; ROLLBACK of all fixture data', rowCountsAfter };
    assert.equal(summary.failed, 0, 'Constraint case failures; see testFailures');
    return result.tests;
  }

  try {
    await client.connect();
    result.identity = await identity();
    if (stage === 'preflight') {
      await client.query('BEGIN READ ONLY');
      result.relations = await relations();
      assert.deepEqual(result.relations, [], 'Unexpected objects; refusing migration');
      result.schemas = await q(`SELECT nspname AS schema,pg_get_userbyid(nspowner) AS owner,
        has_schema_privilege(current_user,oid,'USAGE') AS usage,
        has_schema_privilege(current_user,oid,'CREATE') AS create FROM pg_namespace
        WHERE nspname NOT IN ('pg_catalog','information_schema') AND nspname NOT LIKE 'pg_%'`);
      assert.deepEqual(result.schemas.map(s => s.schema), ['public']);
      assert.ok(result.schemas[0].usage && result.schemas[0].create);
      result.extensionAvailability = await q(`SELECT name,default_version,installed_version
        FROM pg_available_extensions WHERE name='btree_gist'`);
      result.roles = await q(`SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,
        has_database_privilege(rolname,current_database(),'CREATE') AS database_create,
        has_schema_privilege(rolname,'public','CREATE') AS schema_create,
        has_schema_privilege(rolname,'public','USAGE') AS schema_usage
        FROM pg_roles WHERE rolname IN ('caferacer_app','caferacer_migrator') ORDER BY rolname`);
      await client.query('ROLLBACK');
    } else if (stage === 'migrate') {
      assert.deepEqual(await relations(), [], 'Unexpected objects before migration');
      dbmate('migrate');
      result.catalog = await catalog();
    } else if (stage === 'verify') {
      result.catalog = await catalog();
      result.rowCounts = await requireEmptyFunctionalData();
    } else if (stage === 'test') {
      result.tests = await runTests();
    } else if (stage === 'cycle') {
      result.rowCountsBefore = await requireEmptyFunctionalData();
      const lock = (await q("SELECT pg_try_advisory_lock(hashtext('caferacer:I01.5:public-establishments')) AS acquired"))[0];
      assert.equal(lock.acquired, true, 'Another test run owns this database');
      const policy = readFileSync(new URL('../../db/security/app-privileges.sql', import.meta.url), 'utf8');
      verifySource('policy', policy);
      const beforePrivileges = await readPrivileges(client, tables);
      verifyPrivileges(beforePrivileges);
      const before = await catalog();
      assert.ok(before.sessions, 'Apply the current additive migrations before a complete reconstruction');
      result.before = before;
      if (before.requestLimits) {
        assert.equal(Number((await q('SELECT count(*) AS n FROM public.request_rate_limits'))[0].n), 0, 'Refusing reconstruction of existing counters');
      }
      if (before.sessions) {
        assert.equal(Number((await q('SELECT count(*) AS n FROM public.http_sessions'))[0].n), 0, 'Refusing reconstruction of existing sessions');
      }
      if (before.requestLimits) dbmate('rollback');
      if (before.sessions) {
        dbmate('rollback');
      }
      dbmate('rollback');
      result.reversal = { relations: await relations(), migrations: await q('SELECT version FROM public.schema_migrations') };
      assert.deepEqual(result.reversal.relations.map(r => r.name).sort(), ['schema_migrations', 'schema_migrations_pkey']);
      assert.deepEqual(result.reversal.migrations, []);
      dbmate('migrate');
      result.catalog = await catalog();
      result.rowCounts = await requireEmptyFunctionalData();
      for (const key of ['columns', 'constraints', 'indexes', 'migrations', 'extensions', 'sessions', 'requestLimits']) {
        assert.deepEqual(result.catalog[key], before[key], key);
      }
      await client.query('BEGIN');
      await client.query(`SELECT set_config('caferacer.expected_database','caferacer_test',true),
        set_config('caferacer.migrator_role','caferacer_migrator',true),
        set_config('caferacer.app_role','caferacer_app',true)`);
      await client.query(policy);
      if (result.catalog.sessions) {
        const sessionPolicy = readFileSync(new URL('../../db/security/session-privileges.sql', import.meta.url), 'utf8');
        verifySource('sessionPolicy', sessionPolicy);
        await client.query(sessionPolicy);
        await verifySessionPrivileges(client);
      }
      if (result.catalog.requestLimits) {
        const limitPolicy = readFileSync(new URL('../../db/security/request-limit-privileges.sql', import.meta.url), 'utf8');
        verifySource('requestLimitPolicy', limitPolicy);
        await client.query(limitPolicy);
        await verifyRequestLimitPrivileges(client);
      }
      result.privileges = await readPrivileges(client, tables);
      verifyPrivileges(result.privileges);
      assert.deepEqual(result.privileges, beforePrivileges);
      await client.query('COMMIT');
      result.reconstructionIdentical = true;
    } else if (stage === 'down') {
      result.rowCountsBefore = await requireEmptyFunctionalData();
      if ((await q("SELECT to_regclass('public.request_rate_limits') IS NOT NULL AS present"))[0].present) {
        assert.equal(Number((await q('SELECT count(*) AS n FROM public.request_rate_limits'))[0].n), 0, 'Refusing deletion of existing counters');
      }
      if ((await q("SELECT to_regclass('public.http_sessions') IS NOT NULL AS present"))[0].present) {
        assert.equal(Number((await q('SELECT count(*) AS n FROM public.http_sessions'))[0].n), 0, 'Refusing deletion of existing sessions');
      }
      dbmate('rollback');
      result.relationsAfter = await relations();
      result.migrationsAfter = await q('SELECT version FROM public.schema_migrations ORDER BY version');
      if (result.migrationsAfter.length) {
        result.catalog = await catalog(); result.rowCounts = await requireEmptyFunctionalData();
      } else assert.deepEqual(result.relationsAfter.map(r => r.name).sort(), ['schema_migrations', 'schema_migrations_pkey']);
      result.extensionRetained = await q("SELECT extname,extversion FROM pg_extension WHERE extname='btree_gist'");
    } else if (stage === 'rebuild') {
      const remaining = await q('SELECT version FROM public.schema_migrations ORDER BY version');
      if (remaining.length) {
        await catalog(); await requireEmptyFunctionalData();
      } else assert.deepEqual((await relations()).map(r => r.name).sort(), ['schema_migrations', 'schema_migrations_pkey']);
      dbmate('migrate');
      result.catalog = await catalog();
      result.rowCounts = await requireEmptyFunctionalData();
    }
    result.passed = true;
  } catch (error) {
    // Never serialize connection parameters, SQL parameter values or server error details.
    result.passed = false;
    result.error = { code: error.code ?? 'LOCAL_ERROR', constraint: error.constraint ?? null,
      message: error instanceof assert.AssertionError || !error.code ? error.message : 'PostgreSQL error; sensitive details withheld' };
    process.exitCode = 1;
  } finally {
    await client.query('ROLLBACK').catch(() => {});
    await client.end().catch(() => {});
    result.finishedAt = new Date().toISOString();
    writeResult(evidenceFile, { database: 'caferacer_test', migration: version, ...result });
    console.log(JSON.stringify({ stage, passed: result.passed, counts: result.catalog?.counts,
      tests: result.tests?.summary, dbmate: result.dbmate, error: result.error }, null, 2));
  }

}

await runCli(import.meta.url, main, 'initial-schema-validation');
