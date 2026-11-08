import { requestLimitVersion, verifyRequestLimitPrivileges } from "../request-limit-verification.js";
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import pg from 'pg';
import { validateApplicationOperations } from '../../tests/db/app-privileges-validation.js';
import { resultFile, writeResult, runCli } from '../evidence.js';
import { readPrivileges as readEffectivePrivileges, verifyPrivileges } from '../verification.js';
import { migrationVersions, verifySessionPrivileges } from '../session-verification.js';

async function main() {
  // Only this local test target is authorized. Neither PGDATABASE from backend/.env
  // nor ambient PG*/DATABASE_URL variables can select the database used here.
  // The SQL policy itself accepts explicit database/role settings for later adaptation.
  // Commands from repo root: node backend/db/security/app-privileges.js preflight|apply|verify|test
  // Optional private app credentials: --app-env path (PGUSER/PGPASSWORD or a validated test DATABASE_URL).
  const stage = process.argv[2];
  assert.ok(['preflight', 'apply', 'verify', 'test'].includes(stage));
  const option = process.argv.indexOf('--app-env');
  const appEnvPath = option === -1 ? new URL('../../.env', import.meta.url) : resolve(process.argv[option + 1]);
  const migratorEnv = parseEnv(readFileSync(new URL('../../.env.dbmate.test', import.meta.url), 'utf8'));
  const appEnv = parseEnv(readFileSync(appEnvPath, 'utf8'));
  const target = new URL(migratorEnv.DATABASE_URL);
  function checkTarget(url, user) {
    assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
    assert.equal(decodeURIComponent(url.pathname), '/caferacer_test', 'Refusing any other database');
    assert.equal(decodeURIComponent(url.username), user);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.ok([...url.searchParams.keys()].every(k => k === 'sslmode'));
  }
  checkTarget(target, 'caferacer_migrator');
  let appTarget;
  if (appEnv.DATABASE_URL) {
    appTarget = new URL(appEnv.DATABASE_URL);
    checkTarget(appTarget, 'caferacer_app');
    assert.equal(appTarget.host, target.host);
  } else {
    assert.equal(appEnv.PGUSER, 'caferacer_app');
    assert.ok(appEnv.PGPASSWORD, 'Missing private application password');
    appTarget = new URL(target);
    appTarget.username = 'caferacer_app';
    appTarget.password = encodeURIComponent(appEnv.PGPASSWORD);
  }
  const owner = new pg.Client({ connectionString: target.toString(), connectionTimeoutMillis: 5000 });
  const app = new pg.Client({ connectionString: appTarget.toString(), connectionTimeoutMillis: 5000 });
  for (const [client, role] of [[owner, 'caferacer_migrator'], [app, 'caferacer_app']]) {
    assert.equal(client.connectionParameters.database, 'caferacer_test');
    assert.equal(client.connectionParameters.user, role);
  }
  const policySql = readFileSync(new URL('./app-privileges.sql', import.meta.url), 'utf8');
  const migrationSql = readFileSync(new URL('../migrations/20261105195930_initial_schema.sql', import.meta.url), 'utf8');
  const evidenceFile = resultFile('app-privileges-validation');
  const digest = text => createHash('sha256').update(text).digest('hex');
  const tables = [...migrationSql.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
  const result = { stage, startedAt: new Date().toISOString(),
    scriptSha256: digest(readFileSync(new URL(import.meta.url))),
    policySha256: digest(policySql), migrationSha256: digest(migrationSql) };

  const q = async (text, values) => (await owner.query(text, values)).rows;
  async function identity(client, expectedRole) {
    const { rows: [row] } = await client.query(`SELECT current_database() AS database,current_user AS role,
      current_setting('server_version') AS version,inet_server_port() AS port`);
    assert.equal(row.database, 'caferacer_test'); assert.equal(row.role, expectedRole);
    assert.match(row.version, /^18\./);
    return row;
  }
  async function emptyData() {
    const actual = await q(`SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f') ORDER BY c.relname`);
    assert.deepEqual(actual.map(r => r.relname), [...tables, 'schema_migrations', ...(actual.some(t => t.relname === 'http_sessions') ? ['http_sessions'] : []), ...(actual.some(t => t.relname === 'request_rate_limits') ? ['request_rate_limits'] : [])].sort(), 'Unexpected public objects');
    const counts = {};
    for (const table of tables) {
      assert.match(table, /^[a-z_]+$/);
      counts[table] = Number((await q(`SELECT count(*) AS n FROM public.${table}`))[0].n);
      assert.equal(counts[table], 0, `Unexpected data in ${table}; refusing fixture tests`);
    }
    assert.deepEqual(await q('SELECT version FROM public.schema_migrations ORDER BY version'), actual.some(t => t.relname === 'request_rate_limits') ? [...migrationVersions, {version: requestLimitVersion}] : actual.some(t => t.relname === 'http_sessions') ? migrationVersions : migrationVersions.slice(0, 1));
    return counts;
  }
  async function readPrivileges() {
    return readEffectivePrivileges(owner, tables);
  }

  async function validatePolicyGuards() {
    const checks = [];
    const settings = async database => owner.query(`SELECT set_config('caferacer.expected_database',$1,true),
      set_config('caferacer.migrator_role','caferacer_migrator',true),
      set_config('caferacer.app_role','caferacer_app',true)`, [database]);
    await owner.query('BEGIN');
    try {
      await settings('forbidden_target');
      await assert.rejects(() => owner.query(policySql), { code: 'P0001' });
      checks.push({ name: 'refuses-wrong-expected-database-without-changing-database', passed: true });
    } finally { await owner.query('ROLLBACK'); }
    return checks;
  }

  try {
    await owner.connect(); await app.connect();
    await owner.query("SET statement_timeout='10s'"); await app.query("SET statement_timeout='10s'");
    result.connections = { migrator: await identity(owner, 'caferacer_migrator'), app: await identity(app, 'caferacer_app') };
    result.rowsBefore = await emptyData();
    result.before = await readPrivileges();
    const sessionsInstalled = (await q("SELECT to_regclass('public.http_sessions') IS NOT NULL AS present"))[0].present;
    if (stage === 'apply') {
      await owner.query('BEGIN');
      await owner.query(`SELECT set_config('caferacer.expected_database',$1,true),
        set_config('caferacer.migrator_role',$2,true),set_config('caferacer.app_role',$3,true)`,
      ['caferacer_test', 'caferacer_migrator', 'caferacer_app']);
      await owner.query(policySql);
      if (sessionsInstalled) {
        const sessionPolicy = readFileSync(new URL('./session-privileges.sql', import.meta.url), 'utf8');

        await owner.query(sessionPolicy); await verifySessionPrivileges(owner);
      }
      if ((await q("SELECT to_regclass('public.request_rate_limits') IS NOT NULL AS present"))[0].present) {
        const limitPolicy = readFileSync(new URL('./request-limit-privileges.sql', import.meta.url), 'utf8');
        await owner.query(limitPolicy);
        await verifyRequestLimitPrivileges(owner);
      }
      result.after = await readPrivileges();
      verifyPrivileges(result.after);
      await owner.query('COMMIT');
      result.committed = true;
    } else if (stage !== 'preflight') {
      verifyPrivileges(result.before);
      if (stage === 'test') {
        result.tests = await validateApplicationOperations({ app });
        result.policyChecks = await validatePolicyGuards();
      }
    }
    if (sessionsInstalled) result.sessionPrivileges = await verifySessionPrivileges(owner);
    if ((await q("SELECT to_regclass('public.request_rate_limits') IS NOT NULL AS present"))[0].present) {
      result.requestLimitPrivileges = await verifyRequestLimitPrivileges(owner);
    }

    result.rowsAfter = await emptyData();
    result.passed = true;
  } catch (error) {
    result.passed = false;
    result.error = { code: error.code ?? 'LOCAL_ERROR', constraint: error.constraint ?? null,
      message: error instanceof assert.AssertionError || !error.code || error.code === '42703' ? error.message : 'Database operation failed; details withheld' };
    if (error.validationResults) result.tests = error.validationResults;
    process.exitCode = 1;
  } finally {
    await app.query('ROLLBACK').catch(() => {}); await owner.query('ROLLBACK').catch(() => {});
    await app.end().catch(() => {}); await owner.end().catch(() => {});
    result.finishedAt = new Date().toISOString();
    writeResult(evidenceFile, { database: 'caferacer_test', ...result });
    console.log(JSON.stringify({ stage, passed: result.passed, committed: result.committed,
      idempotencyVerified: result.idempotencyVerified, tests: result.tests?.summary, error: result.error }, null, 2));
  }

}

await runCli(import.meta.url, main, 'app-privileges-validation');
