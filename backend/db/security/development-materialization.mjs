import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { resolveBinary } from 'dbmate';
import { readEvidence, writeEvidence } from '../evidence.mjs';

// Local development by default; --repro explicitly selects caferacer_repro.
// Reproduction reuses only checked test connection settings, never its database.
// From repo root: node backend/db/security/development-materialization.mjs <stage>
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
const evidenceUrl = new URL(reproduction ? './reproduction-materialization.results.json' : './development-materialization.results.json', import.meta.url);
const digest = text => createHash('sha256').update(text).digest('hex');
const migration = readFileSync(migrationUrl, 'utf8');
const policy = readFileSync(policyUrl, 'utf8');
assert.ok(!/^-- migrate:(up|down).*transaction\s*:\s*false/im.test(migration));
const tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
assert.equal(tables.length, 23);
const structuralEvidence = readEvidence(new URL('../tests/initial-schema-validation.results.json', import.meta.url));
const expectedSchema = structuralEvidence.stages.findLast(s => s.stage === 'verify' && s.passed);
const privilegeEvidence = readEvidence(new URL('../tests/app-privileges-validation.results.json', import.meta.url));
const expectedPrivileges = privilegeEvidence.stages.findLast(s => s.stage === 'verify' && s.passed);
assert.equal(digest(migration), expectedSchema.migrationSha256, 'Structural migration changed since validation');
assert.equal(digest(policy), expectedPrivileges.policySha256, 'Privilege policy changed since validation');
const record = { stage, startedAt: new Date().toISOString(), migrationSha256: digest(migration), policySha256: digest(policy),
  scriptSha256: digest(readFileSync(new URL(import.meta.url))) };
const evidence = existsSync(evidenceUrl) ? readEvidence(evidenceUrl) : { database: databaseName, stages: [] };
assert.equal(evidence.database, databaseName);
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
  const columns = await q(`SELECT c.relname AS table_name,a.attname AS column_name,format_type(a.atttypid,a.atttypmod) AS type,
    a.attnotnull AS not_null,a.attidentity AS identity,pg_get_expr(d.adbin,d.adrelid) AS default_value
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
    WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname,a.attnum`, [tables]);
  const constraints = await q(`SELECT c.relname AS table_name,con.conname AS name,con.contype AS kind,
    con.convalidated AS validated,con.conenforced AS enforced,con.condeferrable AS deferrable,con.condeferred AS deferred,
    con.confdeltype AS on_delete,con.confupdtype AS on_update,pg_get_constraintdef(con.oid,true) AS definition,
    ARRAY(SELECT a.attname::text FROM unnest(con.conkey) WITH ORDINALITY k(id,ord)
      JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=k.id ORDER BY k.ord) AS columns
    FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname,con.conname`, [tables]);
  const indexes = await q(`SELECT t.relname AS table_name,i.relname AS name,am.amname AS method,
    x.indisunique AS unique,x.indisvalid AS valid,x.indisready AS ready,
    pg_get_indexdef(i.oid) AS definition,pg_get_expr(x.indpred,x.indrelid) AS predicate
    FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid JOIN pg_class t ON t.oid=x.indrelid
    JOIN pg_namespace n ON n.oid=t.relnamespace JOIN pg_am am ON am.oid=i.relam
    WHERE n.nspname='public' AND t.relname=ANY($1) ORDER BY t.relname,i.relname`, [tables]);
  const migrations = await q('SELECT version FROM public.schema_migrations ORDER BY version');
  const extensions = await q(`SELECT e.extname AS name,e.extversion AS version,n.nspname AS schema
    FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE extname='btree_gist'`);
  const catalog = { columns, constraints, indexes, migrations, extensions };
  for (const key of Object.keys(catalog)) assert.deepEqual(catalog[key], expectedSchema.catalog[key], key);
  const rowCounts = {};
  for (const table of tables) {
    assert.match(table, /^[a-z_]+$/);
    rowCounts[table] = Number((await q(`SELECT count(*) AS n FROM public.${table}`))[0].n);
    assert.equal(rowCounts[table], expectedRows(table), `Unexpected data in ${table}`);
  }
  return { ...catalog, counts: expectedSchema.catalog.counts, matchesValidatedTestCatalog: true, rowCounts };
}
async function privileges() {
  const columns = await q(`SELECT c.relname AS table_name,a.attname AS column_name,a.attidentity AS identity,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'SELECT') AS select,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'INSERT') AS insert,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'UPDATE') AS update,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'REFERENCES') AS references,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'INSERT WITH GRANT OPTION') AS insert_grant_option,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'UPDATE WITH GRANT OPTION') AS update_grant_option
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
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
  const sequences = await q(`SELECT c.relname AS name,has_sequence_privilege('caferacer_app',c.oid,'USAGE') AS usage,
    has_sequence_privilege('caferacer_app',c.oid,'SELECT') AS select,has_sequence_privilege('caferacer_app',c.oid,'UPDATE') AS update
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='S' ORDER BY c.relname`);
  const roles = await q(`SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles
    WHERE rolname IN ('caferacer_app','caferacer_migrator') ORDER BY rolname`);
  const [scope] = await q(`SELECT has_database_privilege('caferacer_app',current_database(),'CONNECT') AS connect,
    has_database_privilege('caferacer_app',current_database(),'CREATE') AS database_create,
    has_schema_privilege('caferacer_app','public','USAGE') AS schema_usage,
    has_schema_privilege('caferacer_app','public','CREATE') AS schema_create`);
  const defaultPrivileges = await q(`SELECT pg_get_userbyid(defaclrole) AS role,defaclnamespace::regnamespace::text AS schema,
    defaclobjtype AS kind,defaclacl::text AS acl FROM pg_default_acl ORDER BY 1,2,3`);
  const actual = { columns, tables: tableRights, sequences, roles, scope, defaultPrivileges };
  assert.deepEqual(actual, expectedPrivileges.before, 'Privileges differ from validated policy');
  return { ...actual, matchesValidatedTestPrivileges: true };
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
    record.privileges = await privileges();
    await owner.query('COMMIT');
    record.policyCommitted = true;
    record.appCheck = await appReadOnlyCheck();
  } else if (stage === 'verify') {
    record.catalog = await structuralCatalog(); record.privileges = await privileges(); record.appCheck = await appReadOnlyCheck();
    if (reproduction) {
      const seedEvidence = JSON.parse(readFileSync(new URL('../seeds/minimal-demo.repro.results.json', import.meta.url)));
      assert.equal(seedEvidence.database, databaseName); assert.equal(seedEvidence.passed, true);
      assert.equal(seedEvidence.mode, 'load'); assert.equal(seedEvidence.runs.length, 1);
      assert.equal(seedEvidence.runs[0].outcome, 'committed');
      assert.equal(seedEvidence.seedSha256, digest(readFileSync(new URL('../seeds/minimal-demo.sql', import.meta.url))));
      assert.equal(seedEvidence.scriptSha256, digest(readFileSync(new URL('../seeds/minimal-demo.mjs', import.meta.url))));
      const demo = (await app.query(`SELECT e.est_trade_name AS name,e.est_active AS active,
        e.est_latitude AS latitude,e.est_longitude AS longitude,e.est_description AS description,
        c.cac_balance AS balance,c.cac_usr_id AS user_owner
        FROM public.establishments e JOIN public.credit_accounts c ON c.cac_est_id=e.est_id
        ORDER BY e.est_trade_name`)).rows;
      assert.deepEqual(demo, [
        { name: 'Demostración Álamo', active: true, latitude: '40.000000', longitude: '-4.000000',
          description: 'Establecimiento ficticio para comprobar la consulta inicial.', balance: 0, user_owner: null },
        { name: 'Demostración Olmo', active: false, latitude: null, longitude: null,
          description: null, balance: 0, user_owner: null },
      ]);
      record.persistentDemo = { independentlyReadAsApplication: true, rows: demo, seedSha256: seedEvidence.seedSha256 };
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
  record.finishedAt = new Date().toISOString(); evidence.stages.push(record);
  writeEvidence(evidenceUrl, evidence);
  console.log(JSON.stringify({ stage, passed: record.passed, dbmate: record.dbmate, counts: record.catalog?.counts,
    policyCommitted: record.policyCommitted, applicationTablesRead: record.appCheck?.functionalTablesRead, error: record.error }, null, 2));
}
