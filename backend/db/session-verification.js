import assert from 'node:assert/strict';

export const sessionVersion = '20261108101921';
export const migrationVersions = [{ version: '20261105195930' }, { version: sessionVersion }];

export function verifySessionCatalog(catalog) {
  for (const [name, type] of [['sid', 'character varying'], ['sess', 'json'], ['expire', 'timestamp(6) without time zone']]) {
    assert(catalog.columns.some(c => c.column_name === name && c.type === type && c.not_null), `Missing session column: ${name}`);
  }
  assert(catalog.constraints.some(c => c.kind === 'p' && c.columns.join() === 'sid'), 'Missing session primary key');
  assert(catalog.indexes.some(index => index.name === 'http_sessions_expire_idx' && index.valid), 'Missing session expiry index');
}

export async function verifySessionPrivileges(client) {
  const { rows: [rights] } = await client.query(`SELECT
    has_table_privilege('caferacer_app','public.http_sessions','SELECT')
      AND has_column_privilege('caferacer_app','public.http_sessions','sid','INSERT')
      AND has_column_privilege('caferacer_app','public.http_sessions','sess','INSERT')
      AND has_column_privilege('caferacer_app','public.http_sessions','expire','INSERT')
      AND has_table_privilege('caferacer_app','public.http_sessions','DELETE') AS read_insert_delete,
    has_column_privilege('caferacer_app','public.http_sessions','sess','UPDATE')
      AND has_column_privilege('caferacer_app','public.http_sessions','expire','UPDATE') AS update_content,
    has_column_privilege('caferacer_app','public.http_sessions','sid','UPDATE') AS update_sid,
    has_table_privilege('caferacer_app','public.http_sessions','TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') AS forbidden,
    pg_has_role('caferacer_app',c.relowner,'USAGE') OR pg_has_role('caferacer_app',c.relowner,'SET') AS owner_access
    FROM pg_class c WHERE c.oid='public.http_sessions'::regclass`);
  assert.deepEqual(rights, { read_insert_delete: true, update_content: true, update_sid: false, forbidden: false, owner_access: false });
  return rights;
}
