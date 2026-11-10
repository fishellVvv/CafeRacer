import assert from 'node:assert/strict';

export const requestLimitVersion = '20261108185602';
export const recipientLookupVersion = '20261110133000';
export const requestLimitTable = 'request_rate_limits';

export function verifyRequestLimitCatalog(catalog) {
  for (const [name, type] of [['counter', 'text'], ['subject', 'bytea'], ['events', 'timestamp with time zone[]']]) {
    assert(catalog.columns.some(c => c.column_name === name && c.type === type && c.not_null), `Missing rate-limit column: ${name}`);
  }
  assert(catalog.constraints.some(c => c.kind === 'p' && c.columns.join() === 'counter,subject'), 'Missing counter primary key');
  for (const name of ['request_rate_limits_counter_ck', 'request_rate_limits_subject_ck', 'request_rate_limits_events_ck']) {
    assert(catalog.constraints.some(c => c.name === name && c.validated && c.enforced), `Missing counter constraint: ${name}`);
  }
}

export async function verifyRequestLimitPrivileges(client) {
  const { rows: [rights] } = await client.query(`SELECT
    has_table_privilege('caferacer_app','public.request_rate_limits','SELECT')
      AND has_table_privilege('caferacer_app','public.request_rate_limits','INSERT') AS read_insert,
    has_column_privilege('caferacer_app','public.request_rate_limits','events','UPDATE') AS update_events,
    has_column_privilege('caferacer_app','public.request_rate_limits','counter','UPDATE')
      OR has_column_privilege('caferacer_app','public.request_rate_limits','subject','UPDATE') AS update_key,
    has_table_privilege('caferacer_app','public.request_rate_limits','DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') AS forbidden,
    pg_has_role('caferacer_app',c.relowner,'USAGE') OR pg_has_role('caferacer_app',c.relowner,'SET') AS owner_access
    FROM pg_class c WHERE c.oid='public.request_rate_limits'::regclass`);
  assert.deepEqual(rights, { read_insert: true, update_events: true, update_key: false, forbidden: false, owner_access: false });
  return rights;
}
