import { verifyRequestLimitPrivileges } from "../request-limit-verification.js";
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { resolveBinary } from 'dbmate';
import { resultFile, writeResult, runCli } from '../evidence.js';
import { verifySessionPrivileges } from '../session-verification.js';
import { verificationSources, readCatalog, verifyCatalog, readPrivileges, verifyPrivileges, verifyMinimalDemo, verifySource } from '../verification.js';

async function main() {
  // Local development by default; --repro explicitly selects caferacer_repro.
  // Reproduction reuses only checked test connection settings, never its database.
  // From repo root: node backend/db/security/development-materialization.js <stage>
  // Stages: preflight, migrate, permissions, verify. No database creation, down,
  // fixture writes, SQL permission changes beyond the existing policy, or schema dump.
  const stage = process.argv[2];
  assert.ok(['preflight', 'migrate', 'permissions', 'verify'].includes(stage));
  assert.ok(process.argv.length === 3 || (process.argv.length === 4 && process.argv[3] === '--repro'));
  const reproduction = process.argv[3] === '--repro';
  const databaseName = reproduction ? 'caferacer_repro' : 'caferacer_dev';
  const privateFile = reproduction ? '.env.dbmate.test' : '.env.dbmate';
  const env = parseEnv(readFileSync(new URL(`../../${privateFile}`, import.meta.url), 'utf8'));
  const appEnv = parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
  const target = new URL(env.DATABASE_URL);
  assert.ok(['postgres:', 'postgresql:'].includes(target.protocol));
  assert.equal(decodeURIComponent(target.pathname), reproduction ? '/caferacer_test' : '/caferacer_dev');
  assert.equal(decodeURIComponent(target.username), 'caferacer_migrator');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
  assert.ok([...target.searchParams.keys()].every(k => k === 'sslmode'));
  assert.equal(appEnv.PGUSER, 'caferacer_app');
  assert.ok(appEnv.PGPASSWORD);
  if (!reproduction) {
    assert.equal(appEnv.PGDATABASE, 'caferacer_dev');
    assert.equal(appEnv.PGHOST.replace(/^\[|\]$/g, ''), target.hostname.replace(/^\[|\]$/g, ''));
    assert.equal(Number(appEnv.PGPORT), Number(target.port || 5432));
  }
  if (reproduction) target.pathname = '/caferacer_repro';
  assert.equal(decodeURIComponent(target.pathname), `/${databaseName}`);
  const connectionString = target.toString();
  const appTarget = new URL(target);
  appTarget.username = 'caferacer_app';
  appTarget.password = encodeURIComponent(appEnv.PGPASSWORD);
  const owner = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  const app = reproduction
    ? new pg.Client({ connectionString: appTarget.toString(), connectionTimeoutMillis: 5000 })
    : new pg.Client({ database: appEnv.PGDATABASE, user: appEnv.PGUSER, password: appEnv.PGPASSWORD,
      host: appEnv.PGHOST, port: Number(appEnv.PGPORT), ssl: false, connectionTimeoutMillis: 5000 });
  for (const [client, user] of [[owner, 'caferacer_migrator'], [app, 'caferacer_app']]) {
    assert.equal(client.connectionParameters.database, databaseName);
    assert.equal(client.connectionParameters.user, user);
  }
  const migrationUrl = new URL('../migrations/20261105195930_initial_schema.sql', import.meta.url);
  const policyUrl = new URL('./app-privileges.sql', import.meta.url);
  const schemaUrl = new URL('../schema.sql', import.meta.url);
  const evidenceUrl = resultFile(reproduction ? 'reproduction-materialization' : 'development-materialization');
  const digest = text => createHash('sha256').update(text).digest('hex');
  const migration = readFileSync(migrationUrl, 'utf8');
  const policy = readFileSync(policyUrl, 'utf8');
  assert.ok(!/^-- migrate:(up|down).*transaction\s*:\s*false/im.test(migration));
  const tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
  assert.equal(tables.length, 23);
  verifySource('migration', migration);
  verifySource('policy', policy);
  const record = { verificationSources: verificationSources(), stage, startedAt: new Date().toISOString(), migrationSha256: digest(migration), policySha256: digest(policy),
    scriptSha256: digest(readFileSync(new URL(import.meta.url))) };
  const expectedRows = table => reproduction && stage === 'verify' && ['establishments', 'credit_accounts'].includes(table) ? 2 : 0;
  const q = async (text, params) => (await owner.query(text, params)).rows;
  async function relations() {
    return q(`SELECT n.nspname AS schema,c.relname AS name,c.relkind AS kind FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema')
      AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%' ORDER BY 1,2`);
  }
  async function identity(client, role) {
    const { rows: [row] } = await client.query(`SELECT current_database() AS database,current_user AS role,
      current_setting('server_version') AS version,inet_server_port() AS port`);
    assert.equal(row.database, databaseName); assert.equal(row.role, role); assert.match(row.version, /^18\./);
    return row;
  }
  async function preflight() {
    const objects = await relations();
    assert.deepEqual(objects, [], 'Unexpected objects; refusing to migrate');
    const schemas = await q(`SELECT nspname AS schema,pg_get_userbyid(nspowner) AS owner,
      has_schema_privilege(current_user,oid,'USAGE') AS usage,has_schema_privilege(current_user,oid,'CREATE') AS create
      FROM pg_namespace WHERE nspname NOT IN ('pg_catalog','information_schema') AND nspname NOT LIKE 'pg_%'`);
    assert.deepEqual(schemas.map(s => s.schema), ['public']);
    assert.equal(schemas[0].owner, 'pg_database_owner');
    assert.ok(schemas[0].usage && schemas[0].create);
    const customFunctions = await q(`SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND NOT EXISTS (SELECT 1 FROM pg_depend d
        WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')`);
    assert.deepEqual(customFunctions, [], 'Unexpected non-extension functions');
    const customTypes = await q(`SELECT typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
      WHERE n.nspname='public' AND t.typtype IN ('e','d','r','c') AND NOT EXISTS
      (SELECT 1 FROM pg_depend d WHERE d.classid='pg_type'::regclass AND d.objid=t.oid AND d.deptype='e')`);
    assert.deepEqual(customTypes, [], 'Unexpected custom types');
    const [database] = await q(`SELECT current_setting('search_path') AS search_path,pg_encoding_to_char(encoding) AS encoding,
      datcollate AS collation,datctype AS ctype,datlocprovider AS locale_provider,
      pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname=current_database()`);
    assert.equal(database.owner, 'caferacer_migrator');
    assert.equal(database.encoding, 'UTF8');
    assert.equal(database.collation, 'Spanish_Spain.1252');
    assert.equal(database.ctype, 'Spanish_Spain.1252');
    assert.equal(database.locale_provider, 'c');
    const roles = await q(`SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls,
      has_database_privilege(rolname,current_database(),'CREATE') AS database_create,
      has_schema_privilege(rolname,'public','CREATE') AS schema_create,
      pg_has_role(rolname,'caferacer_migrator','SET') AS can_set_migrator
      FROM pg_roles WHERE rolname IN ('caferacer_app','caferacer_migrator') ORDER BY rolname`);
    const application = roles.find(r => r.rolname === 'caferacer_app');
    for (const flag of ['rolsuper', 'rolcreatedb', 'rolcreaterole', 'rolbypassrls', 'database_create', 'schema_create', 'can_set_migrator']) assert.equal(application[flag], false, flag);
    const extension = await q("SELECT name,default_version,installed_version FROM pg_available_extensions WHERE name='btree_gist'");
    assert.equal(extension[0]?.default_version, '1.8');
    return { objects, schemas, database, roles, extension, customFunctions, customTypes };
  }
  async function structuralCatalog() {
    const catalog = await readCatalog(owner, tables);
    record.catalog = catalog;
    const counts = verifyCatalog(catalog);
    const rowCounts = {};
    for (const table of tables) {
      assert.match(table, /^[a-z_]+$/);
      rowCounts[table] = Number((await q(`SELECT count(*) AS n FROM public.${table}`))[0].n);
      assert.equal(rowCounts[table], expectedRows(table), `Unexpected data in ${table}`);
    }
    return { ...catalog, counts, matchesVerificationContract: true, rowCounts };
  }
  async function privileges() {
    const actual = await readPrivileges(owner, tables);
    record.privileges = actual;
    verifyPrivileges(actual);
    if (record.catalog?.sessions) record.sessionPrivileges = await verifySessionPrivileges(owner);
    if (record.catalog?.requestLimits) record.requestLimitPrivileges = await verifyRequestLimitPrivileges(owner);
    return { ...actual, matchesVerificationContract: true };
  }

  async function appReadOnlyCheck() {
    await app.query('BEGIN READ ONLY');
    const rows = {};
    for (const table of tables) {
      rows[table] = Number((await app.query(`SELECT count(*) AS n FROM public.${table}`)).rows[0].n);
      assert.equal(rows[table], expectedRows(table));
    }
    await app.query('COMMIT');
    return { connection: await identity(app, 'caferacer_app'), readOnlyTransaction: true,
      functionalTablesRead: Object.keys(rows).length, rowCounts: rows, fixtureWrites: false };
  }

  try {
    await owner.connect(); await app.connect();
    record.connections = { migrator: await identity(owner, 'caferacer_migrator'), app: await identity(app, 'caferacer_app') };
    if (stage === 'preflight' || stage === 'migrate') record.preflight = await preflight();
    if (stage === 'migrate') {
      const childEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(PG|DBMATE|DATABASE_URL)/i.test(key)));
      childEnv.CAFERACER_I002_DEV_URL = connectionString;
      const args = ['--env', 'CAFERACER_I002_DEV_URL', '--env-file', privateFile, '--migrations-dir', './db/migrations',
        '--migrations-table', 'public.schema_migrations', '--no-dump-schema', '--migration-lock', '--migration-lock-timeout', '10s', 'migrate'];
      const before = existsSync(schemaUrl) ? digest(readFileSync(schemaUrl)) : null;
      const child = spawnSync(resolveBinary(), args, { cwd: fileURLToPath(new URL('../../', import.meta.url)), env: childEnv, encoding: 'utf8', timeout: 30000 });
      const redact = text => String(text ?? '').replaceAll(connectionString, '[REDACTED_URL]').replaceAll(env.DATABASE_URL, '[REDACTED_URL]')
        .replaceAll(decodeURIComponent(target.password) || '[NO_PASSWORD]', '[REDACTED_PASSWORD]')
        .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED_URL]');
      record.dbmate = { command: `dbmate ${args.join(' ')}`, status: child.status, output: redact(child.stdout) + redact(child.stderr),
        transactions: 'Dbmate default; no transaction:false', schemaDump: false };
      assert.equal(child.status, 0, 'Dbmate failed; inspect sanitized evidence');
      assert.equal(existsSync(schemaUrl) ? digest(readFileSync(schemaUrl)) : null, before);
      record.catalog = await structuralCatalog();
    } else if (stage === 'permissions') {
      record.catalog = await structuralCatalog();
      await owner.query('BEGIN');
      await owner.query(`SELECT set_config('caferacer.expected_database',$1,true),set_config('caferacer.migrator_role',$2,true),
        set_config('caferacer.app_role',$3,true)`, [databaseName, 'caferacer_migrator', 'caferacer_app']);
      await owner.query(policy);
      if (record.catalog.sessions) {
        const sessionPolicy = readFileSync(new URL('./session-privileges.sql', import.meta.url), 'utf8');
        verifySource('sessionPolicy', sessionPolicy);
        await owner.query(sessionPolicy);
      }
      if (record.catalog.requestLimits) {
        const limitPolicy = readFileSync(new URL('./request-limit-privileges.sql', import.meta.url), 'utf8');
        verifySource('requestLimitPolicy', limitPolicy); await owner.query(limitPolicy);
      }
      record.privileges = await privileges();
      await owner.query('COMMIT');
      record.policyCommitted = true;
      record.appCheck = await appReadOnlyCheck();
    } else if (stage === 'verify') {
      record.catalog = await structuralCatalog(); record.privileges = await privileges(); record.appCheck = await appReadOnlyCheck();
      if (reproduction) {
        const seed = readFileSync(new URL('../seeds/minimal-demo.sql', import.meta.url));
        verifySource('minimalSeed', seed);
        record.persistentDemo = { independentlyReadAsApplication: true,
          ...await verifyMinimalDemo(app, tables), seedSha256: digest(seed) };
      }
    }
    assert.equal(digest(readFileSync(migrationUrl)), record.migrationSha256);
    assert.equal(digest(readFileSync(policyUrl)), record.policySha256);
    record.passed = true;
  } catch (error) {
    record.passed = false; process.exitCode = 1;
    record.error = { code: error.code ?? 'LOCAL_ERROR', constraint: error.constraint ?? null,
      message: error instanceof assert.AssertionError || !error.code ? error.message : 'Database operation failed; details withheld' };
  } finally {
    // Closing an unsuccessful transaction aborts it; no Dbmate rollback is issued.
    await app.end().catch(() => {}); await owner.end().catch(() => {});
    record.finishedAt = new Date().toISOString();
    writeResult(evidenceUrl, { database: databaseName, ...record });
    console.log(JSON.stringify({ stage, passed: record.passed, dbmate: record.dbmate, counts: record.catalog?.counts,
      policyCommitted: record.policyCommitted, applicationTablesRead: record.appCheck?.functionalTablesRead, error: record.error }, null, 2));
  }

}

await runCli(import.meta.url, main, process.argv.includes('--repro') ? 'reproduction-materialization' : 'development-materialization');
