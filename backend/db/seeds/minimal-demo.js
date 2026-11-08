import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import pg from 'pg';
import { resultFile, writeResult, runCli } from '../evidence.js';
import { verificationSources, verifyMinimalDemo, verifySource } from '../verification.js';

async function main() {
  // From repo root: node backend/db/seeds/minimal-demo.js validate
  // Future explicit load: ... load --confirm-empty-development (never test/production).
  // Independent reproduction: ... load --confirm-empty-reproduction (caferacer_repro only).
  // Requires an idle, empty local database; it is not an upsert or a business service.
  const sqlUrl = new URL('./minimal-demo.sql', import.meta.url);
  const migrationUrl = new URL('../migrations/20261105195930_initial_schema.sql', import.meta.url);
  const policyUrl = new URL('../security/app-privileges.sql', import.meta.url);
  let evidenceUrl = resultFile('minimal-demo');
  const sha256 = data => createHash('sha256').update(data).digest('hex');
  const evidence = { verificationSources: verificationSources(), passed: false, runs: [], startedAt: new Date().toISOString() };
  let client;
  let connected = false;
  let transaction = false;
  let validation;
  let reproduction;

  try {
    const args = process.argv.slice(2);
    validation = args.length === 1 && args[0] === 'validate';
    const loading = args.length === 2 && args[0] === 'load' &&
      ['--confirm-empty-development', '--confirm-empty-reproduction'].includes(args[1]);
    reproduction = loading && args[1] === '--confirm-empty-reproduction';
    assert.ok(validation || loading, 'Expected validate or load with an explicit confirmation flag');
    const database = validation ? 'caferacer_test' : reproduction ? 'caferacer_repro' : 'caferacer_dev';
    if (reproduction) evidenceUrl = resultFile('minimal-demo-repro');
    if (loading && !reproduction) evidenceUrl = resultFile('minimal-demo-dev');
    evidence.mode = args[0];
    evidence.database = database;
    const privateFile = validation || reproduction ? '../../.env.dbmate.test' : '../../.env.dbmate';
    const migratorEnv = parseEnv(readFileSync(new URL(privateFile, import.meta.url), 'utf8'));
    const appEnv = parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
    const target = new URL(migratorEnv.DATABASE_URL);
    assert.ok(['postgres:', 'postgresql:'].includes(target.protocol));
    assert.equal(decodeURIComponent(target.pathname), reproduction ? '/caferacer_test' : `/${database}`);
    assert.equal(decodeURIComponent(target.username), 'caferacer_migrator');
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
    assert.ok([...target.searchParams.keys()].every(key => key === 'sslmode'));
    assert.equal(appEnv.PGUSER, 'caferacer_app');
    assert.ok(appEnv.PGPASSWORD);
    if (loading && !reproduction) {
      assert.equal(appEnv.PGDATABASE, database);
      assert.equal(appEnv.PGHOST, target.hostname.replace(/^\[|\]$/g, ''));
      assert.equal(String(appEnv.PGPORT || '5432'), target.port || '5432');
    }
    if (reproduction) target.pathname = '/caferacer_repro';
    assert.equal(decodeURIComponent(target.pathname), `/${database}`);
    // Test/reproduction destination comes from the checked URL, never ambient env.
    target.username = 'caferacer_app';
    target.password = encodeURIComponent(appEnv.PGPASSWORD);
    client = new pg.Client({ connectionString: target.toString(), connectionTimeoutMillis: 5000 });
    assert.equal(client.connectionParameters.database, database);
    assert.equal(client.connectionParameters.user, 'caferacer_app');
    const migration = readFileSync(migrationUrl, 'utf8');
    const seed = readFileSync(sqlUrl, 'utf8');
    verifySource('minimalSeed', seed);
    const tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)/g)].map(match => match[1]);
    assert.equal(tables.length, 23);
    evidence.seedSha256 = sha256(seed);
    evidence.scriptSha256 = sha256(readFileSync(new URL(import.meta.url)));
    evidence.migrationSha256 = sha256(migration);
    evidence.policySha256 = sha256(readFileSync(policyUrl));
    await client.connect();
    connected = true;
    const query = async (text, values) => (await client.query(text, values)).rows;
    const [identity] = await query(`SELECT current_database() AS database, current_user AS role,
      current_setting('server_version') AS version`);
    assert.equal(identity.database, database);
    assert.equal(identity.role, 'caferacer_app');
    assert.match(identity.version, /^18\./);
    evidence.identity = identity;
    const actualTables = await query(`SELECT c.relname FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f') ORDER BY c.relname`);
    assert.deepEqual(actualTables.map(row => row.relname), [...tables, 'schema_migrations', ...(actualTables.some(t => t.relname === 'http_sessions') ? ['http_sessions'] : []), ...(actualTables.some(t => t.relname === 'request_rate_limits') ? ['request_rate_limits'] : [])].sort());
    const counts = async () => {
      const result = {};
      for (const table of tables) {
        assert.match(table, /^[a-z_]+$/);
        result[table] = Number((await query(`SELECT count(*) AS n FROM public.${table}`))[0].n);
      }
      return result;
    };
    const empty = async () => {
      const actual = await counts();
      assert.ok(Object.values(actual).every(count => count === 0), 'Nonempty database: refusing seed');
      return actual;
    };
    evidence.before = await empty();
    const [scope] = await query(`SELECT
      has_schema_privilege(current_user,'public','CREATE') AS schema_create,
      has_table_privilege(current_user,'public.schema_migrations','SELECT') AS migration_read,
      NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relkind='S' AND (
          has_sequence_privilege(current_user,c.oid,'USAGE') OR
          has_sequence_privilege(current_user,c.oid,'SELECT') OR
          has_sequence_privilege(current_user,c.oid,'UPDATE'))) AS no_sequence_rights`);
    assert.deepEqual(scope, { schema_create: false, migration_read: false, no_sequence_rights: true });
    evidence.privileges = scope;
    async function begin() {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      transaction = true;
      await client.query(`SET LOCAL search_path = pg_catalog, public;
        SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '2s';
        SET LOCAL idle_in_transaction_session_timeout = '30s'`);
      await empty();
    }
    for (let round = 1; round <= (validation ? 3 : 1); round++) {
      await begin();
      const inserted = await query(seed);
      const checked = await verifyMinimalDemo(client, tables, inserted);
      // Reject a repeated load before issuing INSERT; existing rows remain unchanged.
      await assert.rejects(empty, /Nonempty database/);
      assert.deepEqual(await counts(), checked.counts);
      let expectedError;
      if (validation && round === 3) {
        await assert.rejects(() => query('UPDATE public.credit_accounts SET cac_balance=-1'), error => {
          assert.equal(error.code, '23514');
          expectedError = error.code;
          return true;
        });
      }
      await client.query(validation ? 'ROLLBACK' : 'COMMIT');
      transaction = false;
      if (validation) await empty();
      evidence.runs.push({ round, passed: true, ...checked, nonemptyGuard: true,
        outcome: validation ? 'rolled-back' : 'committed', ...(expectedError ? { expectedError } : {}) });
    }
    evidence.after = await counts();
    evidence.passed = true;
    process.stdout.write(JSON.stringify({ database, mode: args[0], passed: true,
      runs: evidence.runs.length, remainingRows: Object.values(evidence.after).reduce((a,b) => a+b,0) }) + '\n');
  } catch (error) {
    // Never print connection strings, environment contents, passwords or raw driver errors.
    evidence.failureCode = /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'VALIDATION_FAILED';
    process.stderr.write(`Minimal demo failed (${evidence.failureCode}); no automatic retry.\n`);
    process.exitCode = 1;
  } finally {
    if (transaction && connected) {
      try { await client.query('ROLLBACK'); } catch { evidence.passed = false; process.exitCode = 1; }
    }
    if (client) await client.end().catch(() => { evidence.passed = false; process.exitCode = 1; });
    // Each target has its own current report; never append previous executions.
    {
      evidence.finishedAt = new Date().toISOString();
      writeResult(evidenceUrl, evidence);
    }
  }

}

await runCli(import.meta.url, main, process.argv.includes('--confirm-empty-reproduction') ? 'minimal-demo-repro' : process.argv.includes('--confirm-empty-development') ? 'minimal-demo-dev' : 'minimal-demo');
