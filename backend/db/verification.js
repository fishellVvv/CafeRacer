import assert from 'node:assert/strict';
import { migrationVersions, verifySessionCatalog } from './session-verification.js';
import { requestLimitVersion, recipientLookupVersion, verifyRequestLimitCatalog } from './request-limit-verification.js';

const imageVariantsVersion = '20261122000000';
const thumbnailColumns = ['fil_thumbnail_storage_locator', 'fil_thumbnail_size_bytes', 'fil_thumbnail_width', 'fil_thumbnail_height'];

// Structural smoke checks complement the migrations and behavioural SQL tests.
export function verifyCatalog(actual) {
  const { columns, constraints, indexes } = actual;
  const hasImageVariants = actual.migrations.some(migration => migration.version === imageVariantsVersion);
  const tables = new Set(columns.map(column => column.table_name));
  assert.equal(tables.size, 23, 'Expected the 23 functional tables');
  assert.equal(columns.length, hasImageVariants ? 210 : 206, 'Unexpected functional column count');
  assert.equal(constraints.filter(c => c.kind === 'f').length, 51, 'Unexpected foreign key count');
  assert.equal(constraints.filter(c => c.kind === 'p').length, 23, 'Expected one functional primary key per table');
  for (const name of ['cac_owner_xor', 'cac_balance_range', 'mpe_no_overlap', 'pbl_no_active_overlap']) {
    assert(constraints.some(c => c.name === name && c.validated && c.enforced), `Missing active constraint: ${name}`);
  }
  for (const name of ['usr_email_normalized_uq', 'stp_name_normalized_uq']) {
    assert(indexes.some(index => index.name === name && index.unique && index.valid), `Missing unique index: ${name}`);
  }
  if (hasImageVariants) {
    for (const name of ['fil_image_variants_ck', 'fil_thumbnail_storage_locator_uq'])
      assert(constraints.some(c => c.name === name && c.validated && c.enforced), `Missing active constraint: ${name}`);
  }
  assert(actual.extensions.some(extension => extension.name === 'btree_gist'), 'btree_gist is required');
  assert.deepEqual(actual.migrations, actual.requestLimits ? [...migrationVersions, { version: requestLimitVersion },
    ...(hasImageVariants || actual.migrations.some(migration => migration.version === recipientLookupVersion) ? [{ version: recipientLookupVersion }] : []),
    ...(hasImageVariants ? [{ version: imageVariantsVersion }] : [])]
    : actual.sessions ? migrationVersions : migrationVersions.slice(0, 1));
  if (actual.sessions) verifySessionCatalog(actual.sessions);
  if (actual.requestLimits) { assert(actual.sessions); verifyRequestLimitCatalog(actual.requestLimits); }
  return { tables: tables.size, columns: columns.length, foreignKeys: 51, primaryKeys: 23,
    checks: constraints.filter(c => c.kind === 'c').length,
    uniqueConstraints: constraints.filter(c => c.kind === 'u').length,
    exclusions: constraints.filter(c => c.kind === 'x').length, indexes: indexes.length,
    identities: columns.filter(c => c.identity === 'a').length,
    defaults: columns.filter(c => c.default_value !== null).length };
}

export function verifyPrivileges(actual, { allowPendingThumbnailGrants = false } = {}) {
  assert.deepEqual(actual.scope, { connect: true, schema_usage: true, schema_create: false,
    database_create: false, unsafe_role: false, migrator_access: false, migration_access: false, sequence_access: false });
  for (const table of actual.tables) {
    assert.equal(table.select, true, table.table_name);
    assert.equal(table.insert, table.table_name !== 'service_types', table.table_name);
    assert.equal(table.update, ['users', 'credit_accounts'].includes(table.table_name), table.table_name);
    assert.equal(table.delete, table.table_name === 'files', table.table_name);
    assert.equal(table.owner_access, false, table.table_name);
    assert.equal(table.forbidden, false, table.table_name);
  }
  assert.equal(actual.tables.length, 7);
  const thumbnails = actual.columns.filter(column => column.table_name === 'files');
  assert.deepEqual(thumbnails.map(column => column.column_name).sort(), thumbnails.length ? [...thumbnailColumns].sort() : []);
  for (const column of thumbnails) {
    if (!allowPendingThumbnailGrants) assert.equal(column.insert, true, column.column_name);
    assert.equal(column.update, false, column.column_name);
  }
  const baseColumns = actual.columns.filter(column => column.table_name !== 'files');
  for (const column of baseColumns) {
    assert.equal(column.update, column.column_name === 'usr_phone', column.column_name);
    if (column.column_name === 'usr_id') assert.equal(column.insert, false);
  }
  assert.equal(baseColumns.length, 6);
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
  if (!includeSessions) return { columns, constraints, indexes };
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

export async function readPrivileges(client) {
  const q = async (text, params) => (await client.query(text, params)).rows;
  const [scope] = await q(`SELECT has_database_privilege('caferacer_app',current_database(),'CONNECT') AS connect,
    has_schema_privilege('caferacer_app','public','USAGE') AS schema_usage,
    has_schema_privilege('caferacer_app','public','CREATE') AS schema_create,
    has_database_privilege('caferacer_app',current_database(),'CREATE') AS database_create,
    (SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls FROM pg_roles WHERE rolname='caferacer_app') AS unsafe_role,
    pg_has_role('caferacer_app','caferacer_migrator','USAGE') OR pg_has_role('caferacer_app','caferacer_migrator','SET') AS migrator_access,
    has_any_column_privilege('caferacer_app','public.schema_migrations','SELECT,INSERT,UPDATE,REFERENCES')
      OR has_table_privilege('caferacer_app','public.schema_migrations','DELETE,TRUNCATE,TRIGGER') AS migration_access,
    EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND CASE WHEN c.relkind='S'
        THEN has_sequence_privilege('caferacer_app',c.oid,'USAGE,SELECT,UPDATE') ELSE false END) AS sequence_access`);
  const tables = await q(`SELECT c.relname AS table_name,
    has_table_privilege('caferacer_app',c.oid,'SELECT') AS select,
    has_any_column_privilege('caferacer_app',c.oid,'INSERT') AS insert,
    has_any_column_privilege('caferacer_app',c.oid,'UPDATE') AS update,
    has_table_privilege('caferacer_app',c.oid,'DELETE') AS delete,
    pg_has_role('caferacer_app',c.relowner,'USAGE') OR pg_has_role('caferacer_app',c.relowner,'SET') AS owner_access,
    has_table_privilege('caferacer_app',c.oid,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') AS forbidden
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname`,
  [['users', 'credit_accounts', 'credit_movements', 'operation_records', 'files', 'memberships', 'service_types']]);
  const columns = await q(`SELECT c.relname AS table_name,a.attname AS column_name,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'INSERT') AS insert,
    has_column_privilege('caferacer_app',c.oid,a.attnum,'UPDATE') AS update
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
    WHERE n.nspname='public' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped
      AND a.attname=ANY($1) ORDER BY c.relname,a.attnum`,
  [['usr_id', 'usr_phone', 'mbr_usr_id', 'cac_usr_id', 'cac_est_id', 'esv_est_id', ...thumbnailColumns]]);
  return { scope, tables, columns };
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
