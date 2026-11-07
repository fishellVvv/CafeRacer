import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { z } from 'zod';

const dataUrl = new URL('./establishments-demo.json', import.meta.url);
const evidenceUrl = new URL('./establishments-demo.results.json', import.meta.url);
const migrationUrl = new URL('../migrations/20261105195930_initial_schema.sql', import.meta.url);
const hash = value => createHash('sha256').update(value).digest('hex');
const columns = ['est_trade_name', 'est_address', 'est_active', 'est_description',
  'est_latitude', 'est_longitude', 'est_opening_hours', 'est_contact_phone',
  'est_contact_email', 'est_operational_notices'];
const text = z.string().refine(value => value.trim().length > 0);
const coordinate = limit => z.string().regex(/^-?\d+\.\d{6}$/u)
  .refine(value => Math.abs(Number(value)) <= limit);
const fixtureSchema = z.array(z.strictObject({
  establishment: z.strictObject({
    est_trade_name: text, est_address: text, est_active: z.boolean(),
    est_description: text.nullable(), est_latitude: coordinate(90), est_longitude: coordinate(180),
    est_opening_hours: text.nullable(), est_contact_phone: text.nullable(),
    est_contact_email: z.email().nullable(), est_operational_notices: text.nullable(),
  }),
  services: z.array(z.strictObject({ type: text, name: text.nullable(),
    description: text.nullable(), available: z.boolean() })),
})).min(1);

export const validateFixtures = fixtures => fixtureSchema.parse(fixtures);

export function developmentTarget(value) {
  const target = new URL(value);
  assert.ok(['postgres:', 'postgresql:'].includes(target.protocol));
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
  assert.equal(decodeURIComponent(target.pathname), '/caferacer_dev');
  assert.equal(decodeURIComponent(target.username), 'caferacer_migrator');
  assert.ok([...target.searchParams.keys()].every(key => key === 'sslmode'));
  return target;
}

async function typeFor(client, name) {
  const { rows } = await client.query(`SELECT stp_id, stp_name FROM public.service_types
    WHERE lower(btrim(stp_name)) = lower(btrim($1))`, [name]);
  assert.ok(rows.length <= 1, 'Ambiguous service type');
  return rows[0];
}

export async function verifyFixture(client, fixture) {
  const { rows } = await client.query(`SELECT est_id, ${columns.join(', ')}
    FROM public.establishments WHERE lower(btrim(est_trade_name)) = lower(btrim($1))`,
  [fixture.establishment.est_trade_name]);
  assert.equal(rows.length, 1, 'Expected one matching establishment');
  const { est_id: id, ...stored } = rows[0];
  assert.deepEqual(stored, fixture.establishment, 'Existing establishment differs; refusing overwrite');
  const { rows: accounts } = await client.query(`SELECT cac_id, cac_usr_id, cac_balance
    FROM public.credit_accounts WHERE cac_est_id = $1`, [id]);
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].cac_usr_id, null);
  assert.equal(accounts[0].cac_balance, 0, 'Existing balance differs; refusing reset');
  const { rows: services } = await client.query(`SELECT esv_id, esv_stp_id,
    esv_name AS name, esv_description AS description, esv_available AS available
    FROM public.establishment_services WHERE esv_est_id = $1 ORDER BY esv_id`, [id]);
  const expected = [];
  for (const service of fixture.services) {
    const type = await typeFor(client, service.type);
    assert.ok(type, 'Missing service type');
    expected.push({ esv_stp_id: type.stp_id, name: service.name,
      description: service.description, available: service.available });
  }
  const canonical = values => values.map(value => JSON.stringify(value)).sort();
  assert.deepEqual(canonical(services.map(({ esv_id, ...value }) => {
    assert.match(esv_id, /^[1-9]\d*$/u);
    return value;
  })), canonical(expected), 'Existing services differ; refusing repair');
  return { id, accountId: accounts[0].cac_id, serviceIds: services.map(s => s.esv_id) };
}

// The caller owns one transaction and locks the four affected tables first.
export async function insertFixtures(client, fixtures, inserted) {
  const outcomes = [];
  for (const fixture of fixtures) {
    const { rows: matches } = await client.query(`SELECT est_id FROM public.establishments
      WHERE lower(btrim(est_trade_name)) = lower(btrim($1))`, [fixture.establishment.est_trade_name]);
    assert.ok(matches.length <= 1, 'Ambiguous establishment name');
    if (matches.length) {
      outcomes.push({ action: 'already-present', ...await verifyFixture(client, fixture) });
      continue;
    }
    const { rows: [establishment] } = await client.query(`INSERT INTO public.establishments
      (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING est_id`,
    columns.map(column => fixture.establishment[column]));
    inserted.establishments.push(establishment.est_id);
    const { rows: [account] } = await client.query(`INSERT INTO public.credit_accounts (cac_est_id)
      VALUES ($1) RETURNING cac_id, cac_balance`, [establishment.est_id]);
    assert.equal(account.cac_balance, 0);
    inserted.credit_accounts.push(account.cac_id);
    for (const service of fixture.services) {
      let type = await typeFor(client, service.type);
      if (!type) {
        ({ rows: [type] } = await client.query(`INSERT INTO public.service_types (stp_name)
          VALUES ($1) RETURNING stp_id, stp_name`, [service.type]));
        inserted.service_types.push(type.stp_id);
      }
      const { rows: [row] } = await client.query(`INSERT INTO public.establishment_services
        (esv_est_id, esv_stp_id, esv_name, esv_description, esv_available)
        VALUES ($1, $2, $3, $4, $5) RETURNING esv_id`,
      [establishment.est_id, type.stp_id, service.name, service.description, service.available]);
      inserted.establishment_services.push(row.esv_id);
    }
    outcomes.push({ action: 'created', ...await verifyFixture(client, fixture) });
  }
  return outcomes;
}

async function snapshot(client, tables, excluded = {}) {
  const result = {};
  for (const { table, key } of tables) {
    // Identifiers come only from the checked, versioned migration, never CLI data.
    const { rows: [row] } = await client.query(`SELECT count(*)::int AS count,
      encode(sha256(convert_to(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY ${key})::text, '[]'),
        'UTF8')), 'hex') AS sha256
      FROM public.${table} AS t WHERE NOT (${key} = ANY($1::bigint[]))`, [excluded[table] ?? []]);
    result[table] = row;
  }
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  const record = { mode: args[0], passed: false, startedAt: new Date().toISOString(),
    database: 'caferacer_dev', node: process.versions.node };
  let client;
  let transaction = false;
  let recordEvidence = false;
  try {
    const mode = args[0];
    assert.ok((args.length === 1 && ['validate', 'verify'].includes(mode)) ||
      (args.length === 2 && mode === 'load' && args[1] === '--confirm-development'),
    'Expected validate, verify or load --confirm-development');
    recordEvidence = true;
    const data = readFileSync(dataUrl, 'utf8');
    const fixtures = validateFixtures(JSON.parse(data));
    const migration = readFileSync(migrationUrl, 'utf8');
    const tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)\s*\(\s*(\w+)\s/g)]
      .map(match => ({ table: match[1], key: match[2] }));
    assert.equal(tables.length, 23);
    record.dataSha256 = hash(data);
    record.scriptSha256 = hash(readFileSync(new URL(import.meta.url)));
    record.migrationSha256 = hash(migration);
    const env = parseEnv(readFileSync(new URL('../../.env.dbmate', import.meta.url), 'utf8'));
    const target = developmentTarget(env.DATABASE_URL);
    client = new pg.Client({ connectionString: target.toString(), connectionTimeoutMillis: 5000 });
    assert.equal(client.connectionParameters.database, 'caferacer_dev');
    assert.equal(client.connectionParameters.user, 'caferacer_migrator');
    await client.connect();
    const { rows: [identity] } = await client.query(`SELECT current_database() AS database,
      current_user AS role, current_setting('server_version') AS version`);
    assert.equal(identity.database, 'caferacer_dev');
    assert.equal(identity.role, 'caferacer_migrator');
    assert.match(identity.version, /^18\./u);
    record.identity = identity;
    assert.deepEqual((await client.query('SELECT version FROM public.schema_migrations')).rows,
      [{ version: '20261105195930' }]);
    await client.query(mode === 'verify' ? 'BEGIN READ ONLY' : 'BEGIN ISOLATION LEVEL READ COMMITTED');
    transaction = true;
    await client.query(`SET LOCAL search_path = pg_catalog, public;
      SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '2s';
      SET LOCAL idle_in_transaction_session_timeout = '30s'`);
    if (mode !== 'verify') await client.query(`LOCK TABLE public.establishments,
      public.service_types, public.establishment_services, public.credit_accounts
      IN SHARE ROW EXCLUSIVE MODE`);
    record.before = await snapshot(client, tables);
    const inserted = { establishments: [], service_types: [], establishment_services: [], credit_accounts: [] };
    if (mode === 'verify') {
      record.fixtures = [];
      for (const fixture of fixtures) record.fixtures.push(await verifyFixture(client, fixture));
    } else {
      record.fixtures = await insertFixtures(client, fixtures, inserted);
    }
    record.inserted = inserted;
    assert.deepEqual(await snapshot(client, tables, inserted), record.before,
      'Existing rows changed; refusing commit');
    record.inside = await snapshot(client, tables);
    // A failed COMMIT may have an uncertain outcome: never retry automatically.
    record.outcome = mode === 'load' ? 'commit-pending' : 'rollback-pending';
    await client.query(mode === 'load' ? 'COMMIT' : 'ROLLBACK');
    transaction = false;
    record.outcome = mode === 'load' ? 'committed' : 'rolled-back';
    record.after = await snapshot(client, tables);
    assert.deepEqual(record.after, mode === 'load' ? record.inside : record.before);
    record.passed = true;
    console.log(JSON.stringify({ database: record.database, mode, passed: true,
      outcome: record.outcome, fixtures: record.fixtures,
      insertedCounts: Object.fromEntries(Object.entries(inserted).map(([table, ids]) => [table, ids.length])) }));
  } catch (error) {
    record.failureCode = /^[A-Z0-9_]+$/u.test(error.code ?? '') ? error.code : 'DEMO_VALIDATION_FAILED';
    console.error(JSON.stringify({ database: record.database, mode: record.mode, passed: false,
      code: record.failureCode, outcome: record.outcome ?? 'not-committed' }));
    process.exitCode = 1;
  } finally {
    if (transaction && client) {
      try { await client.query('ROLLBACK'); record.rollbackAttempted = true; }
      catch { record.rollbackFailed = true; }
    }
    if (client) await client.end().catch(() => { record.closeFailed = true; process.exitCode = 1; });
    if (recordEvidence) {
      record.finishedAt = new Date().toISOString();
      const evidence = existsSync(evidenceUrl)
        ? JSON.parse(readFileSync(evidenceUrl, 'utf8')) : { database: 'caferacer_dev', runs: [] };
      evidence.runs.push(record);
      writeFileSync(evidenceUrl, JSON.stringify(evidence, null, 2) + '\n');
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
