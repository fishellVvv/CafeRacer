import assert from 'node:assert/strict';

export const sessionVersion = '20261108101921';
export const migrationVersions = [{ version: '20261105195930' }, { version: sessionVersion }];

// Expectations follow the reviewed DDL, not a snapshot of the inspected database.
export function verifySessionCatalog(catalog) {
  assert.deepEqual(catalog.columns, [
    ['sid', 'character varying'], ['sess', 'json'], ['expire', 'timestamp(6) without time zone'],
  ].map(([column_name, type]) => ({ table_name: 'http_sessions', column_name, type,
    not_null: true, identity: '', default_value: null })));
  const constraints = catalog.constraints;
  assert.equal(constraints.length, 4);
  for (const c of constraints) {
    assert.equal(c.table_name, 'http_sessions');
    assert.equal(c.validated, true); assert.equal(c.enforced, true);
    assert.equal(c.deferrable, false); assert.equal(c.deferred, false);
    if (c.kind === 'p') {
      assert.equal(c.name, 'http_sessions_pkey'); assert.equal(c.definition, 'PRIMARY KEY (sid)');
      assert.deepEqual(c.columns, ['sid']);
    } else {
      assert.equal(c.kind, 'n');
      const column = c.name.replace(/^http_sessions_/, '').replace(/_nn$/, '');
      assert(['sid', 'sess', 'expire'].includes(column));
      assert.deepEqual(c.columns, [column]);
      assert.equal(c.definition, `NOT NULL ${column}`);
    }
  }
  assert.deepEqual(catalog.indexes, [
    { name: 'http_sessions_expire_idx', unique: false, definition: 'CREATE INDEX http_sessions_expire_idx ON public.http_sessions USING btree (expire)' },
    { name: 'http_sessions_pkey', unique: true, definition: 'CREATE UNIQUE INDEX http_sessions_pkey ON public.http_sessions USING btree (sid)' },
  ].map(row => ({ table_name: 'http_sessions', ...row, method: 'btree', valid: true, ready: true, predicate: null })));
}

export async function verifySessionPrivileges(client) {
  const { rows: columns } = await client.query(`SELECT a.attname AS name,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'SELECT') AS select,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'INSERT') AS insert,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'UPDATE') AS update,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'REFERENCES') AS references,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'SELECT WITH GRANT OPTION') AS select_grant,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'INSERT WITH GRANT OPTION') AS insert_grant,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'UPDATE WITH GRANT OPTION') AS update_grant
    FROM pg_attribute a WHERE a.attrelid='public.http_sessions'::regclass AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`);
  assert.deepEqual(columns, ['sid', 'sess', 'expire'].map(name => ({ name, select: true, insert: true,
    update: name !== 'sid', references: false, select_grant: false, insert_grant: false, update_grant: false })));
  const { rows: [table] } = await client.query(`SELECT pg_get_userbyid(c.relowner) AS owner,
    pg_has_role('caferacer_app',c.relowner,'USAGE') OR pg_has_role('caferacer_app',c.relowner,'SET') AS owner_access,
    has_table_privilege('caferacer_app',c.oid,'DELETE') AS delete,
    has_table_privilege('caferacer_app',c.oid,'DELETE WITH GRANT OPTION') AS delete_grant,
    has_table_privilege('caferacer_app',c.oid,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') AS forbidden
    FROM pg_class c WHERE c.oid='public.http_sessions'::regclass`);
  assert.deepEqual(table, { owner: 'caferacer_migrator', owner_access: false, delete: true, delete_grant: false, forbidden: false });
  return { columns, table };
}
