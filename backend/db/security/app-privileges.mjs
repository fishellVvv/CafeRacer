import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import pg from 'pg';
import { validateApplicationOperations } from '../tests/app-privileges-validation.mjs';
import { readEvidence, writeEvidence } from '../evidence.mjs';

// Only this local test target is authorized. Neither PGDATABASE from backend/.env
// nor ambient PG*/DATABASE_URL variables can select the database used here.
// The SQL policy itself accepts explicit database/role settings for later adaptation.
// Commands from repo root: node backend/db/security/app-privileges.mjs preflight|apply|verify|test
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
const evidenceFile = new URL('../tests/app-privileges-validation.results.json', import.meta.url);
const digest = text => createHash('sha256').update(text).digest('hex');
const tables = [...migrationSql.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
const expectedUpdates = {
  establishments: 'est_trade_name est_address est_active est_description est_latitude est_longitude est_opening_hours est_contact_phone est_contact_email est_operational_notices',
  users: 'usr_name usr_last_name usr_phone usr_email usr_password_hash usr_active usr_administrative_role usr_est_managed_id',
  merchandise_products: 'mpr_publication_status mpr_name mpr_description mpr_category mpr_price_eur mpr_sizes_description mpr_colours_description mpr_features_description',
  membership_requests: 'mrq_plan mrq_status mrq_confirmed_at mrq_usr_confirmed_by_id mrq_conditions_version mrq_accepted_version mrq_conditions_updated_at mrq_accepted_at mrq_reference_date mrq_plan_months mrq_plan_price_eur mrq_monthly_price_eur mrq_end_date mrq_estimated_amount_eur mrq_confirmed_amount_eur',
  establishment_services: 'esv_stp_id esv_name esv_description esv_available',
  credit_accounts: 'cac_balance',
  routes: 'rte_name rte_difficulty rte_route_type rte_publication_status rte_short_description rte_full_description rte_geographic_area rte_estimated_duration rte_approximate_distance rte_offroad_percentage rte_est_responsible_id rte_fil_gpx_id',
  route_points: 'rpt_sort_order rpt_point_role rpt_est_id rpt_name rpt_latitude rpt_longitude',
  events: 'evt_est_id evt_title evt_description evt_starts_at evt_expected_end_at evt_access_mode evt_publication_status evt_cancelled evt_capacity evt_credit_cost evt_registration_starts_at evt_registration_ends_at',
  organized_rides: 'ord_est_id ord_rte_id ord_title ord_meeting_point ord_starts_at ord_expected_end_at ord_capacity ord_credit_cost ord_registration_starts_at ord_registration_ends_at ord_publication_status ord_cancelled ord_description ord_participation_conditions',
  parking_blocks: 'pbl_est_id pbl_starts_at pbl_ends_at pbl_capacity pbl_credit_cost pbl_cancelled',
  reservations: 'rsv_status rsv_cancelled_at rsv_cancellation_origin rsv_usr_cancelled_by_id rsv_cancellation_reason',
  establishment_images: 'esi_is_primary esi_sort_order', route_images: 'rti_is_primary rti_sort_order',
  event_images: 'evi_is_primary evi_sort_order', organized_ride_images: 'ori_is_primary ori_sort_order',
  merchandise_product_images: 'mpi_is_primary mpi_sort_order',
};
const deletable = new Set(['files', 'route_points', 'establishment_images', 'route_images', 'event_images',
  'organized_ride_images', 'merchandise_product_images']);
const result = { stage, startedAt: new Date().toISOString(), policySha256: digest(policySql), migrationSha256: digest(migrationSql) };
const evidence = existsSync(evidenceFile) ? readEvidence(evidenceFile) : { database: 'caferacer_test', stages: [] };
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
  assert.deepEqual(actual.map(r => r.relname), [...tables, 'schema_migrations'].sort(), 'Unexpected public objects');
  const counts = {};
  for (const table of tables) {
    assert.match(table, /^[a-z_]+$/);
    counts[table] = Number((await q(`SELECT count(*) AS n FROM public.${table}`))[0].n);
    assert.equal(counts[table], 0, `Unexpected data in ${table}; refusing fixture tests`);
  }
  assert.deepEqual(await q('SELECT version FROM public.schema_migrations'), [{ version: '20261105195930' }]);
  return counts;
}
async function readPrivileges() {
  const columns = await q(`SELECT c.relname AS table_name,a.attname AS column_name,a.attidentity AS identity,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'SELECT') AS select,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'INSERT') AS insert,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'UPDATE') AS update,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'REFERENCES') AS references,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'INSERT WITH GRANT OPTION') AS insert_grant_option,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'UPDATE WITH GRANT OPTION') AS update_grant_option
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname,a.attnum`, [[...tables, 'schema_migrations']]);
  const tableRights = await q(`SELECT c.relname AS table_name,pg_get_userbyid(c.relowner) AS owner,
    pg_has_role('caferacer_app',c.relowner,'USAGE') OR pg_has_role('caferacer_app',c.relowner,'SET') AS owner_access,
    has_table_privilege('caferacer_app',c.oid,'SELECT') AS select,
    has_any_column_privilege('caferacer_app',c.oid,'INSERT') AS insert,
    has_any_column_privilege('caferacer_app',c.oid,'UPDATE') AS update,
    has_table_privilege('caferacer_app',c.oid,'DELETE') AS delete,
    has_table_privilege('caferacer_app',c.oid,'TRUNCATE') AS truncate,
    has_table_privilege('caferacer_app',c.oid,'REFERENCES') AS references,
    has_table_privilege('caferacer_app',c.oid,'TRIGGER') AS trigger,
    has_table_privilege('caferacer_app',c.oid,'MAINTAIN') AS maintain
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname`, [[...tables, 'schema_migrations']]);
  const sequences = await q(`SELECT c.relname AS name,
    has_sequence_privilege('caferacer_app',c.oid,'USAGE') AS usage,
    has_sequence_privilege('caferacer_app',c.oid,'SELECT') AS select,
    has_sequence_privilege('caferacer_app',c.oid,'UPDATE') AS update
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='S' ORDER BY c.relname`);
  const roles = await q(`SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles
    WHERE rolname IN ('caferacer_app','caferacer_migrator') ORDER BY rolname`);
  const [scope] = await q(`SELECT has_database_privilege('caferacer_app',current_database(),'CONNECT') AS connect,
    has_database_privilege('caferacer_app',current_database(),'CREATE') AS database_create,
    has_schema_privilege('caferacer_app','public','USAGE') AS schema_usage,
    has_schema_privilege('caferacer_app','public','CREATE') AS schema_create`);
  const defaultPrivileges = await q(`SELECT pg_get_userbyid(defaclrole) AS role,defaclnamespace::regnamespace::text AS schema,
    defaclobjtype AS kind,defaclacl::text AS acl FROM pg_default_acl ORDER BY 1,2,3`);
  return { columns, tables: tableRights, sequences, roles, scope, defaultPrivileges };
}
function verifyPrivileges(actual) {
  assert.equal(actual.columns.length, 207); assert.equal(actual.tables.length, 24); assert.equal(actual.sequences.length, 23);
  for (const c of actual.columns) {
    const functional = c.table_name !== 'schema_migrations';
    assert.equal(c.select, functional, c.column_name);
    assert.equal(c.insert, functional && c.table_name !== 'service_types' && c.identity !== 'a', c.column_name);
    assert.equal(c.update, (expectedUpdates[c.table_name] ?? '').split(' ').includes(c.column_name), c.column_name);
    for (const flag of ['references', 'insert_grant_option', 'update_grant_option']) assert.equal(c[flag], false, `${c.column_name}/${flag}`);
  }
  for (const t of actual.tables) {
    assert.equal(t.owner, 'caferacer_migrator');
    assert.equal(t.owner_access, false);
    assert.equal(t.select, t.table_name !== 'schema_migrations');
    assert.equal(t.insert, t.table_name !== 'schema_migrations' && t.table_name !== 'service_types');
    assert.equal(t.update, Boolean(expectedUpdates[t.table_name]));
    assert.equal(t.delete, deletable.has(t.table_name));
    for (const flag of ['truncate', 'references', 'trigger', 'maintain']) assert.equal(t[flag], false, `${t.table_name}/${flag}`);
  }
  for (const s of actual.sequences) for (const flag of ['usage', 'select', 'update']) assert.equal(s[flag], false, s.name);
  assert.deepEqual(actual.scope, { connect: true, database_create: false, schema_usage: true, schema_create: false });
  assert.deepEqual(actual.defaultPrivileges, [], 'Unexpected default ACLs need a separate provisioning review');
  const application = actual.roles.find(r => r.rolname === 'caferacer_app');
  for (const flag of ['rolsuper', 'rolcreatedb', 'rolcreaterole', 'rolbypassrls']) assert.equal(application[flag], false, flag);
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
  assert.deepEqual(await readPrivileges(), result.before);
  await owner.query('BEGIN');
  try {
    // Deliberately drift two direct ACLs in the owner's uncommitted transaction.
    // The independent application connection never receives these widened grants.
    await owner.query('GRANT UPDATE (cmv_concept) ON public.credit_movements TO caferacer_app');
    await owner.query('GRANT SELECT ON public.schema_migrations TO caferacer_app');
    const drift = await readPrivileges();
    assert.equal(drift.columns.find(c => c.column_name === 'cmv_concept').update, true);
    assert.equal(drift.tables.find(t => t.table_name === 'schema_migrations').select, true);
    await settings('caferacer_test');
    await owner.query(policySql);
    const repaired = await readPrivileges();
    verifyPrivileges(repaired);
    assert.deepEqual(repaired, result.before);
    checks.push({ name: 'removes-stale-column-grants-and-metadata-access-atomically', passed: true });
  } finally { await owner.query('ROLLBACK'); }
  assert.deepEqual(await readPrivileges(), result.before);
  return checks;
}

try {
  await owner.connect(); await app.connect();
  await owner.query("SET statement_timeout='10s'"); await app.query("SET statement_timeout='10s'");
  result.connections = { migrator: await identity(owner, 'caferacer_migrator'), app: await identity(app, 'caferacer_app') };
  result.rowsBefore = await emptyData();
  result.before = await readPrivileges();
  if (stage === 'apply') {
    await owner.query('BEGIN');
    await owner.query(`SELECT set_config('caferacer.expected_database',$1,true),
      set_config('caferacer.migrator_role',$2,true),set_config('caferacer.app_role',$3,true)`,
    ['caferacer_test', 'caferacer_migrator', 'caferacer_app']);
    await owner.query(policySql);
    result.after = await readPrivileges();
    verifyPrivileges(result.after);
    await owner.query('COMMIT');
    result.committed = true;
    const previous = evidence.stages.findLast(s => s.stage === 'apply' && s.passed && s.policySha256 === result.policySha256);
    if (previous) {
      assert.deepEqual(result.after, previous.after);
      result.idempotencyVerified = true;
    }
  } else if (stage !== 'preflight') {
    verifyPrivileges(result.before);
    if (stage === 'test') {
      result.tests = await validateApplicationOperations({ owner, app, tables,
        privileges: result.before, expectedUpdates, deletable });
      result.policyChecks = await validatePolicyGuards();
    }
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
  evidence.stages.push(result);
  writeEvidence(evidenceFile, evidence);
  console.log(JSON.stringify({ stage, passed: result.passed, committed: result.committed,
    idempotencyVerified: result.idempotencyVerified, tests: result.tests?.summary, error: result.error }, null, 2));
}
