import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { resolveBinary } from 'dbmate';
import { readCatalog, verifyCatalog, readPrivileges, verifyPrivileges } from '../verification.js';
import { verifySessionPrivileges } from '../session-verification.js';
import { verifyRequestLimitPrivileges } from '../request-limit-verification.js';

// Separate explicit remote profile; local executors and ambient PG*/DATABASE_URL stay untouched.
export function neonConfiguration(env) {
  const keys = ['NEON_EXPECTED_HOST', 'NEON_MIGRATOR_DATABASE_URL', 'NEON_APP_DATABASE_URL',
    'NEON_LOCALE_PROVIDER', 'NEON_COLLATE', 'NEON_CTYPE', 'NEON_LOCALE'];
  assert(Object.keys(env).every(key => keys.includes(key)), 'Unexpected private configuration keys');
  const host = env.NEON_EXPECTED_HOST;
  assert(typeof host === 'string' && /^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.neon\.tech$/u.test(host)
    && !host.includes('-pooler.'), 'An exact direct Neon endpoint is required');
  for (const key of ['NEON_LOCALE_PROVIDER', 'NEON_COLLATE', 'NEON_CTYPE', 'NEON_LOCALE']) assert(typeof env[key] === 'string', `Missing ${key}`);
  assert(['c', 'i', 'b'].includes(env.NEON_LOCALE_PROVIDER), 'Invalid locale provider');
  assert(env.NEON_LOCALE_PROVIDER === 'c' ? env.NEON_COLLATE.trim() && env.NEON_CTYPE.trim()
    : env.NEON_LOCALE.trim(), 'Incomplete locale profile');
  const connection = (key, role) => {
    const uri = new URL(env[key]);
    assert(['postgres:', 'postgresql:'].includes(uri.protocol) && !uri.hash, 'Invalid PostgreSQL URI');
    assert(uri.hostname === host && (uri.port || '5432') === '5432', 'Unexpected endpoint or port');
    assert(decodeURIComponent(uri.pathname) === '/neondb' && decodeURIComponent(uri.username) === role, 'Unexpected database or role');
    assert(uri.password, 'A private password is required');
    assert([...uri.searchParams].length === 1 && uri.searchParams.get('sslmode') === 'verify-full', 'Only sslmode=verify-full is allowed');
    return { url: uri.toString(), client: { host, port: 5432, database: 'neondb', user: role,
      password: decodeURIComponent(uri.password), ssl: { rejectUnauthorized: true, servername: host },
      options: '-c search_path=pg_catalog,public', enableChannelBinding: true,
      connectionTimeoutMillis: 10000, statement_timeout: 30000 } };
  };
  return { migrator: connection('NEON_MIGRATOR_DATABASE_URL', 'caferacer_migrator'),
    app: connection('NEON_APP_DATABASE_URL', 'caferacer_app'),
    locale: { provider: env.NEON_LOCALE_PROVIDER, collation: env.NEON_COLLATE, ctype: env.NEON_CTYPE, name: env.NEON_LOCALE } };
}

export async function verifyNeonConnection(client, role) {
  // pg exposes the client-to-endpoint TLSSocket here; pg_stat_ssl describes the server-side leg of a proxy.
  const socket = client.connection?.stream;
  assert(socket?.encrypted === true && socket.authorized === true, 'An encrypted, certificate-authorized client socket is required');
  assert(client.ssl?.rejectUnauthorized === true && typeof client.ssl.servername === 'string'
    && client.ssl.servername === client.connectionParameters?.host, 'Certificate and hostname verification must remain enabled');
  const { rows: [row] } = await client.query(`SELECT current_database() AS database,current_user AS role,session_user AS login,
    current_setting('server_version_num')::int AS version,pg_is_in_recovery() AS recovery`);
  assert(row.database === 'neondb' && row.role === role && row.login === role, 'Unexpected authenticated identity');
  assert(row.version === 180006 && row.recovery === false, 'PostgreSQL 18.6 and primary are required');
}

async function main() {
  const stage = process.argv[2];
  assert(['preflight', 'migrate', 'permissions', 'verify'].includes(stage), 'Unknown stage');
  const writes = stage === 'migrate' || stage === 'permissions';
  assert(process.argv.length === (writes ? 4 : 3) && (!writes || process.argv[3] === '--confirm-production'), 'Writes require --confirm-production');
  const settings = neonConfiguration(parseEnv(readFileSync(new URL('../../.env.neon', import.meta.url), 'utf8')));
  assert.deepEqual(readdirSync(new URL('../migrations/', import.meta.url)).filter(name => name.endsWith('.sql')).sort(),
    ['20261105195930_initial_schema.sql', '20261108101921_http_sessions.sql', '20261108185602_request_rate_limits.sql'], 'Review changed migrations before remote execution');
  const owner = new pg.Client(settings.migrator.client), app = new pg.Client(settings.app.client);
  const warnings = new Set();
  owner.on('notice', notice => { if (notice.severity === 'WARNING') warnings.add(notice.code); });
  const initial = readFileSync(new URL('../migrations/20261105195930_initial_schema.sql', import.meta.url), 'utf8');
  const tables = [...initial.matchAll(/CREATE TABLE public\.(\w+)/gu)].map(match => match[1]);
  assert.equal(tables.length, 23);
  const expectedTables = [...tables, 'schema_migrations', 'http_sessions', 'request_rate_limits'].sort();
  const result = { stage, passed: false };
  const query = async (sql, values) => (await owner.query(sql, values)).rows;

  async function environment() {
    await verifyNeonConnection(owner, 'caferacer_migrator'); await verifyNeonConnection(app, 'caferacer_app');
    const [database] = await query(`SELECT pg_get_userbyid(datdba) AS owner,pg_encoding_to_char(encoding) AS encoding,
      datlocprovider AS provider,COALESCE(datcollate,'') AS collation,COALESCE(datctype,'') AS ctype,
      COALESCE(datlocale,'') AS locale FROM pg_database WHERE datname=current_database()`);
    assert(database.owner === 'neondb_owner' && database.encoding === 'UTF8', 'Unexpected database owner or encoding');
    assert(database.provider === settings.locale.provider && database.collation === settings.locale.collation
      && database.ctype === settings.locale.ctype && database.locale === settings.locale.name, 'Locale differs from the explicitly reviewed profile');
    const schemas = await query(`SELECT nspname AS name,pg_get_userbyid(nspowner) AS owner FROM pg_namespace
      WHERE nspname NOT IN ('pg_catalog','information_schema') AND nspname NOT LIKE 'pg_%' ORDER BY nspname`);
    assert(schemas.length === 1 && schemas[0].name === 'public'
      && ['pg_database_owner', 'neondb_owner'].includes(schemas[0].owner), 'Unexpected schema or owner; review provisioning');
    const roles = await query(`SELECT rolname,rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,
      has_database_privilege(rolname,current_database(),'CONNECT') AS connect,
      has_database_privilege(rolname,current_database(),'CREATE') AS database_create,
      has_schema_privilege(rolname,'public','USAGE') AS usage,has_schema_privilege(rolname,'public','CREATE') AS schema_create,
      EXISTS(SELECT 1 FROM pg_roles elevated WHERE elevated.rolname IN ('neon_superuser','pg_read_all_data','pg_write_all_data')
        AND (pg_has_role(roles.oid,elevated.oid,'USAGE') OR pg_has_role(roles.oid,elevated.oid,'SET'))) AS broad_access,
      pg_has_role(rolname,'neondb_owner','USAGE') OR pg_has_role(rolname,'neondb_owner','SET') AS owner_access,
      pg_has_role(rolname,'caferacer_migrator','USAGE') OR pg_has_role(rolname,'caferacer_migrator','SET') AS migrator_access
      FROM pg_roles roles WHERE rolname IN ('caferacer_migrator','caferacer_app')`);
    assert.equal(roles.length, 2);
    for (const role of roles) {
      assert(role.rolcanlogin && role.connect && role.usage, 'Missing login, CONNECT or USAGE');
      assert(!role.rolsuper && !role.rolcreatedb && !role.rolcreaterole && !role.rolreplication && !role.rolbypassrls
        && !role.owner_access && !role.broad_access, 'Excessive technical-role privileges');
      const migrator = role.rolname === 'caferacer_migrator';
      assert(role.database_create === migrator && role.schema_create === migrator, 'Unexpected CREATE privileges');
      if (!migrator) assert(!role.migrator_access, 'Application can assume the migrator');
    }
    const [extension] = await query("SELECT trusted FROM pg_available_extension_versions WHERE name='btree_gist' AND version='1.8'");
    assert(extension?.trusted, 'Trusted btree_gist 1.8 must be available');
    assert.equal((await query("SELECT default_version FROM pg_available_extensions WHERE name='btree_gist'"))[0]?.default_version, '1.8');
  }

  async function objects(empty) {
    const extensions = await query(`SELECT extname AS name,extversion AS version,extnamespace::regnamespace::text AS schema,
      pg_get_userbyid(extowner) AS owner FROM pg_extension ORDER BY extname`);
    assert.deepEqual(extensions.map(row => row.name), empty ? ['plpgsql'] : ['btree_gist', 'plpgsql'], 'Unexpected extensions; review before proceeding');
    if (!empty) assert(extensions[0].version === '1.8' && extensions[0].schema === 'public'
      && extensions[0].owner === 'caferacer_migrator', 'Unexpected btree_gist installation');
    const relations = await query(`SELECT c.relname AS name,c.relkind AS kind,pg_get_userbyid(c.relowner) AS owner,
      EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_class'::regclass AND d.objid=c.oid AND d.deptype='e') AS extension
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'`);
    assert(relations.every(row => !row.extension && row.owner === 'caferacer_migrator' && ['r','i','S'].includes(row.kind)), 'Unexpected relations or ownership');
    assert.deepEqual(relations.filter(row => row.kind === 'r').map(row => row.name).sort(), empty ? [] : expectedTables, 'Unexpected tables');
    if (empty) assert.equal(relations.length, 0, 'Expected an empty public schema');
    const functions = await query(`SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')`);
    assert.equal(functions.length, 0, 'Unexpected non-extension functions');
    const types = await query(`SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
      WHERE n.nspname='public' AND t.typtype IN ('e','d','r','c')
      AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_type'::regclass AND d.objid=t.oid AND d.deptype='e')
      AND NOT EXISTS(SELECT 1 FROM pg_class c WHERE c.oid=t.typrelid AND c.relname=ANY($1::text[]) AND c.relkind='r')`, [expectedTables]);
    assert.equal(types.length, 0, 'Unexpected custom types');
    if (!empty) {
      const catalog = await readCatalog(owner, tables);
      result.counts = verifyCatalog(catalog);
      assert(catalog.sessions && catalog.requestLimits, 'All three migrations are required');
      for (const table of expectedTables.filter(name => name !== 'schema_migrations')) {
        assert.equal((await query(`SELECT count(*)::int AS n FROM public.${table}`))[0].n, 0, 'Expected a new database without data');
      }
    }
  }

  async function privileges() {
    verifyPrivileges(await readPrivileges(owner, tables));
    await verifySessionPrivileges(owner); await verifyRequestLimitPrivileges(owner);
  }

  try {
    await owner.connect(); await app.connect(); await environment();
    if (stage === 'preflight' || stage === 'migrate') await objects(true);
    if (stage === 'migrate') {
      const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(PG|DBMATE|DATABASE_URL|CAFERACER_)/iu.test(key)));
      env.CAFERACER_NEON_MIGRATION_URL = settings.migrator.url;
      // Credentials stay in the private child environment, never in argv or captured output.
      const child = spawnSync(resolveBinary(), ['--env', 'CAFERACER_NEON_MIGRATION_URL', '--env-file', '.env.neon',
        '--migrations-dir', './db/migrations', '--migrations-table', 'public.schema_migrations',
        '--no-dump-schema', '--migration-lock', '--migration-lock-timeout', '10s', 'migrate'],
      { cwd: fileURLToPath(new URL('../../', import.meta.url)), env, encoding: 'utf8', timeout: 120000 });
      assert.equal(child.status, 0, 'Dbmate failed; private process output withheld; review before retrying');
      result.migrationsApplied = true;
    }
    if (stage !== 'preflight') await objects(false);
    if (stage === 'permissions') {
      await owner.query('BEGIN');
      try {
        await owner.query(`SELECT set_config('caferacer.expected_database','neondb',true),
          set_config('caferacer.migrator_role','caferacer_migrator',true),set_config('caferacer.app_role','caferacer_app',true)`);
        for (const file of ['app-privileges.sql', 'session-privileges.sql', 'request-limit-privileges.sql']) {
          await owner.query(readFileSync(new URL(file, import.meta.url), 'utf8'));
        }
        await privileges(); await owner.query('COMMIT');
      } catch (error) { await owner.query('ROLLBACK'); throw error; }
      result.permissionsApplied = true;
    }
    if (stage === 'verify' || stage === 'permissions') {
      await privileges(); await app.query('BEGIN READ ONLY');
      try {
        for (const table of expectedTables.filter(name => name !== 'schema_migrations')) {
          assert.equal((await app.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n, 0, 'Application read check failed');
        }
        await app.query('COMMIT');
      } catch (error) { await app.query('ROLLBACK'); throw error; }
      result.applicationTablesRead = 25;
    }
    result.passed = true;
  } catch (error) {
    process.exitCode = 1;
    result.error = { code: /^[0-9A-Z_]+$/u.test(error.code ?? '') ? error.code : 'SETUP_FAILED',
      message: error instanceof assert.AssertionError ? error.message : 'Operation failed; private details omitted' };
  } finally {
    await app.end().catch(() => {}); await owner.end().catch(() => {});
    if (warnings.size) result.warningCodes = [...warnings];
    console.log(JSON.stringify(result, null, 2));
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { await main(); }
  catch { process.exitCode = 1; console.error('Neon setup refused; check stage and private configuration. No connection details shown.'); }
}
