import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { resolveBinary } from 'dbmate';
import { readCatalog, verifyCatalog, readPrivileges, verifyPrivileges } from '../verification.js';
import { verifySessionPrivileges } from '../session-verification.js';
import { verifyRequestLimitPrivileges } from '../request-limit-verification.js';

async function main() {
  const stage = process.argv[2];
  assert(['migrate', 'permissions', 'verify', 'dump'].includes(stage));
  assert(process.argv.length === 3 || (process.argv.length === 4 && process.argv[3] === '--development'));
  const development = process.argv[3] === '--development';
  assert(stage !== 'dump' || !development, 'Dump only from validated test database');
  const database = development ? 'caferacer_dev' : 'caferacer_test';
  const file = development ? '.env.dbmate' : '.env.dbmate.test';
  const target = new URL(parseEnv(readFileSync(new URL('../../' + file, import.meta.url), 'utf8')).DATABASE_URL);
  assert(['postgres:', 'postgresql:'].includes(target.protocol));
  assert.equal(decodeURIComponent(target.pathname), '/' + database);
  assert.equal(decodeURIComponent(target.username), 'caferacer_migrator');
  assert(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
  assert([...target.searchParams].every(([k, v]) => k === 'sslmode' && v === 'disable'));
  const owner = new pg.Client({ connectionString: target.toString(), connectionTimeoutMillis: 5000 });
  const initial = readFileSync(new URL('../migrations/20261105195930_initial_schema.sql', import.meta.url), 'utf8');
  const tables = [...initial.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
  const policy = readFileSync(new URL('./session-privileges.sql', import.meta.url), 'utf8');

  const record = { stage, database, passed: false };
  const q = async (sql, args) => (await owner.query(sql, args)).rows;
  async function functionalData() {
    const data = {};
    for (const table of tables) {
      assert.match(table, /^[a-z_]+$/);
      [data[table]] = await q(`SELECT count(*)::int AS count FROM public.${table}`);
    }
    return data;
  }
  try {
    await owner.connect();
    const [identity] = await q('SELECT current_database() AS database,current_user AS role,current_setting(\'server_version\') AS version');
    assert.equal(identity.database, database); assert.equal(identity.role, 'caferacer_migrator'); assert.match(identity.version, /^18\./);
    const catalog = await readCatalog(owner, tables); verifyCatalog(catalog);
    const actualTables = await q("SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f') ORDER BY c.relname");
    assert.deepEqual(actualTables.map(t => t.relname), [...tables, 'schema_migrations', ...(catalog.sessions ? ['http_sessions'] : []), ...(catalog.requestLimits ? ['request_rate_limits'] : [])].sort());
    verifyPrivileges(await readPrivileges(owner, tables), { allowPendingThumbnailGrants: stage === 'migrate' || stage === 'permissions' });
    record.before = await functionalData();
    if (stage === 'migrate' || stage === 'dump') {
      const childEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(PG|DBMATE|DATABASE_URL)/i.test(k)));
      childEnv.CAFERACER_SESSION_DATABASE = target.toString();
      if (stage === 'dump') {
        await verifySessionPrivileges(owner);
        const version = spawnSync('pg_dump', ['--version'], { env: childEnv, encoding: 'utf8' });
        assert.equal(version.status, 0, 'Compatible pg_dump is required');
        assert.match(version.stdout, /\b18\./, 'pg_dump 18 is required');
      }
      const args = ['--env', 'CAFERACER_SESSION_DATABASE', '--env-file', file,
        '--migrations-dir', './db/migrations', '--migrations-table', 'public.schema_migrations',
        ...(stage === 'dump' ? ['--schema-file', './db/schema.sql', 'dump']
          : ['--no-dump-schema', '--migration-lock', '--migration-lock-timeout', '10s', 'migrate'])];
      const child = spawnSync(resolveBinary(), args, { cwd: fileURLToPath(new URL('../../', import.meta.url)),
        env: childEnv, encoding: 'utf8', timeout: 30000 });
      record.dbmate = { command: stage === 'dump' ? 'dump' : 'migrate', status: child.status,
        schemaDump: stage === 'dump', migrationTransactions: stage === 'migrate' };
      assert.equal(child.status, 0, 'Dbmate failed; private process output withheld');
    }
    const afterCatalog = await readCatalog(owner, tables); verifyCatalog(afterCatalog);
    assert(afterCatalog.sessions, 'Technical session migration is required');
    if (stage === 'permissions') {
      await owner.query('BEGIN');
      await owner.query(`SELECT set_config('caferacer.expected_database',$1,true),
        set_config('caferacer.migrator_role','caferacer_migrator',true),set_config('caferacer.app_role','caferacer_app',true)`, [database]);
      if (afterCatalog.columns.some(column => column.column_name === 'fil_thumbnail_storage_locator')) {
        await owner.query(readFileSync(new URL('./app-privileges.sql', import.meta.url), 'utf8'));
        verifyPrivileges(await readPrivileges(owner, tables));
      }
      await owner.query(policy);
      if (afterCatalog.requestLimits) {
        const limitPolicy = readFileSync(new URL('./request-limit-privileges.sql', import.meta.url), 'utf8');

        await owner.query(limitPolicy);
        record.requestLimitPrivileges = await verifyRequestLimitPrivileges(owner);
      }
      record.privileges = await verifySessionPrivileges(owner);
      await owner.query('COMMIT');
    } else if (stage !== 'migrate') {
      record.privileges = await verifySessionPrivileges(owner);
      if (afterCatalog.requestLimits) record.requestLimitPrivileges = await verifyRequestLimitPrivileges(owner);
    }
    verifyPrivileges(await readPrivileges(owner, tables), { allowPendingThumbnailGrants: stage === 'migrate' });
    record.after = await functionalData(); assert.deepEqual(record.after, record.before);
    record.functionalDataUnchanged = true; record.migrations = afterCatalog.migrations;
    record.passed = true;
  } catch (error) {
    process.exitCode = 1; record.code = error.code ?? 'VALIDATION_FAILED';
    record.message = error instanceof assert.AssertionError ? error.message : 'Infrastructure operation failed; private details withheld';
  } finally {
    await owner.query('ROLLBACK').catch(() => {}); await owner.end();

    console.log(JSON.stringify({ database, stage, passed: record.passed, code: record.code, message: record.message,
      migrations: record.migrations, functionalDataUnchanged: record.functionalDataUnchanged }));
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { await main(); }
  catch { process.exitCode = 1; console.error('Setup failed; private configuration and driver details omitted.'); }
}
