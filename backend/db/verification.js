import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { verificationContract } from './verification-contract.js';
import { migrationVersions, verifySessionCatalog } from './session-verification.js';
import { requestLimitVersion, verifyRequestLimitCatalog } from './request-limit-verification.js';

export function verificationSources() {
  return Object.fromEntries(['verification.js', 'verification-contract.js', 'session-verification.js', 'request-limit-verification.js'].map(file => [file,
    createHash('sha256').update(readFileSync(new URL(file, import.meta.url))).digest('hex')]));
}

// Object key order is irrelevant; array order and every SQL definition are retained.
export function fingerprint(value) {
  const canonical = item => Array.isArray(item) ? item.map(canonical)
    : item !== null && typeof item === 'object'
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, canonical(item[key])])) : item;
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

export function verifyCatalog(actual) {
  for (const [key, expected] of Object.entries(verificationContract.catalog)) {
    const value = key === 'migrations' ? actual.migrations.slice(0, 1) : actual[key];
    assert.equal(fingerprint(value), expected, `Unexpected catalog ${key}; inspect current result`);
  }
  assert.deepEqual(actual.migrations, actual.requestLimits ? [...migrationVersions, { version: requestLimitVersion }]
    : actual.sessions ? migrationVersions : migrationVersions.slice(0, 1));
  if (actual.sessions) verifySessionCatalog(actual.sessions);
  if (actual.requestLimits) { assert(actual.sessions); verifyRequestLimitCatalog(actual.requestLimits); }
  const { columns, constraints, indexes } = actual;
  return { tables: new Set(columns.map(c => c.table_name)).size, columns: columns.length,
    primaryKeys: constraints.filter(c => c.kind === 'p').length,
    foreignKeys: constraints.filter(c => c.kind === 'f').length,
    checks: constraints.filter(c => c.kind === 'c').length,
    uniqueConstraints: constraints.filter(c => c.kind === 'u').length,
    exclusions: constraints.filter(c => c.kind === 'x').length, indexes: indexes.length,
    identities: columns.filter(c => c.identity === 'a').length,
    defaults: columns.filter(c => c.default_value !== null).length };
}

export function verifyPrivileges(actual) {
  assert.equal(fingerprint(actual), verificationContract.privileges,
    'Unexpected effective privileges; inspect current result');
}

export function verifySource(kind, contents) {
  // New API-80 references use LF so Git's checkout line endings do not change
  // their meaning. Historical references retain their original byte checks.
  if (kind === 'requestLimitMigration' || kind === 'requestLimitPolicy') contents = contents.toString().replace(/\r\n/g, '\n');
  assert.equal(createHash('sha256').update(contents).digest('hex'), verificationContract.sources[kind],
    `Unexpected ${kind} source; review the approved verification contract`);
}

export async function readCatalog(client, tables, includeSessions = true) {
  const q = async (text, params) => (await client.query(text, params)).rows;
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
  if (includeSessions) {
    const [{ present }] = await q("SELECT to_regclass('public.http_sessions') IS NOT NULL AS present");
    catalog.sessions = present ? await readCatalog(client, ['http_sessions'], false) : null;
    const [{ present: limits }] = await q("SELECT to_regclass('public.request_rate_limits') IS NOT NULL AS present");
    catalog.requestLimits = limits ? await readCatalog(client, ['request_rate_limits'], false) : null;
  }
  return catalog;
}

export async function readPrivileges(client, tables) {
  const q = async (text, params) => (await client.query(text, params)).rows;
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
  return actual;
}

export async function verifyMinimalDemo(client, tables, inserted) {
  const query = async (text, params) => (await client.query(text, params)).rows;
  if (inserted) {
    assert.equal(inserted.length, 2);
    assert.ok(inserted.every(row => row.cac_balance === 0));
  }
  const rows = await query(`SELECT e.est_id,e.est_trade_name,e.est_address,e.est_active,
    e.est_description,e.est_latitude,e.est_longitude,e.est_opening_hours,e.est_contact_phone,
    e.est_contact_email,e.est_operational_notices,c.cac_id,c.cac_usr_id,c.cac_balance
    FROM public.establishments e JOIN public.credit_accounts c ON c.cac_est_id=e.est_id
    ORDER BY e.est_trade_name`);
  assert.equal(rows.length, 2);
  const active = rows.find(row => row.est_active);
  const inactive = rows.find(row => !row.est_active);
  assert.equal(active.est_trade_name, 'Demostración Álamo');
  assert.equal(active.est_address, 'Dirección ficticia de integración 1');
  assert.equal(inactive.est_address, 'Dirección ficticia de integración 2');
  assert.equal(active.est_description, 'Establecimiento ficticio para comprobar la consulta inicial.');
  assert.equal(active.est_latitude, '40.000000');
  assert.equal(active.est_longitude, '-4.000000');
  assert.equal(inactive.est_trade_name, 'Demostración Olmo');
  for (const key of ['est_description', 'est_latitude', 'est_longitude']) assert.equal(inactive[key], null);
  for (const row of rows) {
    assert.match(row.est_id, /^[1-9]\d*$/);
    assert.match(row.cac_id, /^[1-9]\d*$/);
    assert.equal(row.cac_balance, 0);
    for (const key of ['cac_usr_id','est_opening_hours','est_contact_phone','est_contact_email','est_operational_notices']) {
      assert.equal(row[key], null);
    }
  }
  const visible = await query('SELECT est_id FROM public.establishments WHERE est_active');
  assert.deepEqual(visible.map(row => row.est_id), [active.est_id]);
  const current = {};
  for (const table of tables) {
    assert.match(table, /^[a-z_]+$/);
    current[table] = Number((await query(`SELECT count(*) AS n FROM public.${table}`))[0].n);
  }
  for (const table of tables) assert.equal(current[table], ['establishments','credit_accounts'].includes(table) ? 2 : 0);
  return { counts: current, activeEstablishments: visible.length, zeroBalances: rows.length,
    identitiesChecked: rows.length * 2, optionalNulls: true };
}
