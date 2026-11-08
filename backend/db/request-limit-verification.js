import assert from "node:assert/strict";

export const requestLimitVersion = "20261108185602";
export const requestLimitTable = "request_rate_limits";

// Independent expectations derived from the reviewed API-80 DDL, never a live dump.
export function verifyRequestLimitCatalog(catalog) {
  assert.deepEqual(catalog.columns, [
    ["counter", "text", null], ["subject", "bytea", null], ["events", "timestamp with time zone[]", "ARRAY[]::timestamp with time zone[]"],
  ].map(([column_name, type, default_value]) => ({ table_name: requestLimitTable, column_name, type, not_null: true, identity: "", default_value })));
  const expected = {
    request_rate_limits_pkey: "PRIMARY KEY (counter, subject)",
    request_rate_limits_counter_nn: "NOT NULL counter",
    request_rate_limits_subject_nn: "NOT NULL subject",
    request_rate_limits_events_nn: "NOT NULL events",
    request_rate_limits_counter_ck: "CHECK (counter = ANY (ARRAY['registration_success_ip'::text, 'registration_failure_ip'::text, 'login_failure_ip'::text, 'login_failure_email'::text]))",
    request_rate_limits_subject_ck: "CHECK (octet_length(subject) = 32)",
    request_rate_limits_events_ck: "CHECK (COALESCE(array_ndims(events), 1) = 1 AND COALESCE(array_lower(events, 1), 1) = 1 AND array_position(events, NULL::timestamp with time zone) IS NULL AND cardinality(events) <= CASE counter WHEN 'registration_success_ip'::text THEN 20 WHEN 'login_failure_ip'::text THEN 30 ELSE 10 END)",
  };
  assert.equal(catalog.constraints.length, Object.keys(expected).length);
  assert.equal(new Set(catalog.constraints.map(constraint => constraint.name)).size, Object.keys(expected).length);
  for (const constraint of catalog.constraints) {
    assert.equal(constraint.table_name, requestLimitTable);
    assert.equal(constraint.validated, true); assert.equal(constraint.enforced, true);
    assert.equal(constraint.deferrable, false); assert.equal(constraint.deferred, false);
    assert(Object.hasOwn(expected, constraint.name));
    assert.equal(constraint.definition.replace(/\s+/gu, " ").trim(), expected[constraint.name]);
    assert.equal(constraint.kind, constraint.name.endsWith("_pkey") ? "p" : constraint.name.endsWith("_nn") ? "n" : "c");
    assert.equal(constraint.on_delete, " "); assert.equal(constraint.on_update, " ");
    const columns = constraint.name.endsWith("_pkey") ? ["counter", "subject"]
      : constraint.name === "request_rate_limits_events_ck" ? ["events", "counter"]
      : [constraint.name.replace(/^request_rate_limits_/u, "").replace(/_(?:nn|ck)$/u, "")];
    assert.deepEqual(constraint.columns, columns);
  }
  assert.deepEqual(catalog.indexes, [{ table_name: requestLimitTable, name: "request_rate_limits_pkey", method: "btree", unique: true,
    valid: true, ready: true, definition: "CREATE UNIQUE INDEX request_rate_limits_pkey ON public.request_rate_limits USING btree (counter, subject)", predicate: null }]);
}

export async function verifyRequestLimitPrivileges(client) {
  const { rows } = await client.query(`SELECT a.attname AS name,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'SELECT') AS select,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'INSERT') AS insert,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'UPDATE') AS update,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'REFERENCES') AS references,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'SELECT WITH GRANT OPTION') AS select_grant,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'INSERT WITH GRANT OPTION') AS insert_grant,
    has_column_privilege('caferacer_app',a.attrelid,a.attnum,'UPDATE WITH GRANT OPTION') AS update_grant
    FROM pg_attribute a WHERE a.attrelid='public.request_rate_limits'::regclass AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`);
  assert.deepEqual(rows, ["counter", "subject", "events"].map(name => ({ name, select: true, insert: true, update: name === "events",
    references: false, select_grant: false, insert_grant: false, update_grant: false })));
  const { rows: [table] } = await client.query(`SELECT pg_get_userbyid(c.relowner) AS owner,
    pg_has_role('caferacer_app',c.relowner,'USAGE') OR pg_has_role('caferacer_app',c.relowner,'SET') AS owner_access,
    has_table_privilege('caferacer_app',c.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') AS forbidden
    FROM pg_class c WHERE c.oid='public.request_rate_limits'::regclass`);
  assert.deepEqual(table, { owner: "caferacer_migrator", owner_access: false, forbidden: false });
  return { columns: rows, table };
}
