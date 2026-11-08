import assert from 'node:assert/strict';

// Invoked by ../../db/security/app-privileges.js test, using two independently
// authenticated connections to caferacer_test. No SET ROLE impersonation.
export async function validateApplicationOperations({ owner, app, tables, privileges, expectedUpdates, deletable }) {
  const cases = [];
  const fixtures = {};
  const ids = {};
  const primary = table => privileges.columns.find(c => c.table_name === table && c.identity === 'a').column_name;
  const identifier = value => { assert.match(value, /^[a-z_][a-z_0-9]*$/); return `"${value}"`; };
  const q = async (text, values) => (await app.query(text, values)).rows;
  const start = '2030-03-01T12:00:00Z';
  const end = '2030-03-01T13:00:00Z';
  const instant = '2030-01-01T10:00:00Z';
  async function insert(table, values, override = false) {
    const entries = Object.entries(values);
    return (await q(`INSERT INTO public.${identifier(table)} (${entries.map(([k]) => identifier(k)).join(',')})
      ${override ? 'OVERRIDING SYSTEM VALUE' : ''}
      VALUES (${entries.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, entries.map(([, v]) => v)))[0];
  }
  async function seed(table, values) {
    const row = await insert(table, values);
    assert.match(row[primary(table)], /^\d+$/);
    ids[table] = row[primary(table)]; fixtures[table] = values;
    cases.push({ name: `insert/identity-without-sequence-grants/${table}`, expected: null, actual: null, passed: true });
  }
  async function check(name, action, expected = null) {
    await app.query('SAVEPOINT acl_case');
    let actual = null;
    let failure;
    try { await action(); } catch (error) {
      if (error instanceof assert.AssertionError || !error.code) failure = error;
      else actual = error.code;
    } finally {
      await app.query('ROLLBACK TO SAVEPOINT acl_case'); await app.query('RELEASE SAVEPOINT acl_case');
    }
    cases.push({ name, expected, actual, passed: !failure && actual === expected,
      ...(failure ? { harnessError: failure.message } : {}) });
  }
  let catalogueFixture;
  let cleanupCompleted = false;
  try {
    // The read-only service catalogue is initially empty. One owner-created fixture
    // must be committed so the independent application connection can see it.
    // This is not demonstration data. It is removed by the owner in finally, after
    // ROLLBACK of every other fixture and test. No grants are temporarily widened.
    await owner.query('BEGIN');
    catalogueFixture = (await owner.query(`INSERT INTO public.service_types (stp_name)
      VALUES ('I00.2 ACL test fixture') RETURNING stp_id,stp_name`)).rows[0];
    await owner.query('COMMIT');
    ids.service_types = catalogueFixture.stp_id;
    await app.query('BEGIN');
    await app.query("SET LOCAL TIME ZONE 'Europe/Madrid'");
    await seed('establishments', { est_trade_name: 'ACL fixture', est_address: 'Fixture', est_active: false });
    await seed('files', { fil_file_kind: 'image', fil_storage_locator: 'acl-fixture/image', fil_original_name: 'fixture.png',
      fil_mime_type: 'image/png', fil_size_bytes: 0 });
    await seed('merchandise_products', { mpr_publication_status: 'draft' });
    await seed('users', { usr_name: 'ACL fixture', usr_last_name: 'Fixture', usr_phone: 'fixture',
      usr_email: 'acl-fixture@example.invalid', usr_password_hash: 'not-a-real-password-hash' });
    await seed('memberships', { mbr_usr_id: ids.users });
    await seed('membership_requests', { mrq_usr_id: ids.users, mrq_plan: 'monthly', mrq_requested_at: instant,
      mrq_conditions_version: 1, mrq_plan_months: 1, mrq_plan_price_eur: '10.00', mrq_monthly_price_eur: '10.00' });
    await seed('membership_periods', { mpe_mbr_id: ids.memberships, mpe_mrq_id: ids.membership_requests,
      mpe_plan: 'monthly', mpe_start_date: '2030-01-01', mpe_end_date: '2030-02-01' });
    await seed('establishment_services', { esv_est_id: ids.establishments, esv_stp_id: ids.service_types, esv_available: true });
    await seed('credit_accounts', { cac_usr_id: ids.users });
    await seed('routes', { rte_name: 'Fixture', rte_difficulty: 'easy', rte_route_type: 'circular',
      rte_publication_status: 'unpublished', rte_est_origin_id: ids.establishments, rte_est_responsible_id: ids.establishments,
      rte_fil_gpx_id: ids.files });
    await seed('route_points', { rpt_rte_id: ids.routes, rpt_sort_order: 0, rpt_point_role: 'departure', rpt_latitude: 40, rpt_longitude: -3 });
    await seed('events', { evt_est_id: ids.establishments, evt_title: 'Fixture', evt_description: 'Fixture', evt_starts_at: start,
      evt_expected_end_at: end, evt_access_mode: 'informational', evt_publication_status: 'unpublished', evt_cancelled: false });
    await seed('organized_rides', { ord_est_id: ids.establishments, ord_rte_id: ids.routes, ord_title: 'Fixture',
      ord_meeting_point: 'Fixture', ord_starts_at: start, ord_expected_end_at: end, ord_capacity: 2, ord_credit_cost: 0,
      ord_registration_starts_at: instant, ord_registration_ends_at: start, ord_publication_status: 'unpublished', ord_cancelled: false });
    await seed('parking_blocks', { pbl_est_id: ids.establishments, pbl_starts_at: start, pbl_ends_at: end,
      pbl_capacity: 2, pbl_credit_cost: 0, pbl_cancelled: false });
    await seed('reservations', { rsv_usr_id: ids.users, rsv_evt_id: ids.events, rsv_est_historical_id: ids.establishments,
      rsv_confirmed_at: instant, rsv_status: 'confirmed', rsv_credits_spent: 0 });
    await seed('credit_movements', { cmv_cac_id: ids.credit_accounts, cmv_occurred_at: instant, cmv_operation_type: 'admin_increase',
      cmv_direction: 'credit', cmv_concept: 'Fixture', cmv_amount: 1, cmv_reason_type: 'correction', cmv_comment: 'Fixture',
      cmv_origin: 'human', cmv_usr_responsible_id: ids.users, cmv_balance_after: 1 });
    await seed('operation_records', { orc_occurred_at: instant, orc_operation_type: 'credit_increase', orc_origin: 'human',
      orc_usr_responsible_id: ids.users, orc_cmv_id: ids.credit_movements });
    const associations = [ ['establishment_images', 'esi', 'est', 'establishments'], ['route_images', 'rti', 'rte', 'routes'],
      ['event_images', 'evi', 'evt', 'events'], ['organized_ride_images', 'ori', 'ord', 'organized_rides'],
      ['merchandise_product_images', 'mpi', 'mpr', 'merchandise_products'] ];
    for (const [table, prefix, resource, parent] of associations) await seed(table, {
      [`${prefix}_${resource}_id`]: ids[parent], [`${prefix}_fil_id`]: ids.files,
      [`${prefix}_is_primary`]: true, [`${prefix}_sort_order`]: 0 });

    for (const table of tables) {
      await check(`select/${table}`, async () => {
        const rows = await q(`SELECT * FROM public.${identifier(table)} WHERE ${identifier(primary(table))}=$1`, [ids[table]]);
        assert.equal(rows.length, 1);
      });
      if (table !== 'service_types') await check(`insert/no-explicit-identity/${table}`, () => insert(table, {
        ...fixtures[table], [primary(table)]: '900000000000000000' }, true), '42501');
      await check(`truncate/denied/${table}`, () => q(`TRUNCATE TABLE public.${identifier(table)}`), '42501');
      await check(`alter/denied/${table}`, () => q(`ALTER TABLE public.${identifier(table)} ADD COLUMN acl_test_column TEXT`), '42501');
      await check(`delete/${deletable.has(table) ? 'allowed' : 'denied'}/${table}`, async () => {
        if (table === 'files') {
          const row = await insert('files', { ...fixtures.files, fil_storage_locator: 'acl-fixture/unused' });
          assert.equal((await q('DELETE FROM public.files WHERE fil_id=$1 RETURNING fil_id', [row.fil_id])).length, 1);
        } else {
          assert.equal((await q(`DELETE FROM public.${identifier(table)} WHERE ${identifier(primary(table))}=$1
            RETURNING ${identifier(primary(table))}`, [ids[table]])).length, 1);
        }
      }, deletable.has(table) ? null : '42501');
    }
    await check('files/cannot-delete-referenced-file', () => q('DELETE FROM public.files WHERE fil_id=$1', [ids.files]), '23503');
    await check('catalogue/cannot-insert', () => insert('service_types', { stp_name: 'Forbidden' }), '42501');
    for (const column of privileges.columns.filter(c => c.table_name !== 'schema_migrations')) {
      const allowed = (expectedUpdates[column.table_name] ?? '').split(' ').includes(column.column_name);
      const quoted = identifier(column.column_name);
      await check(`update/${allowed ? 'allowed' : 'denied'}/${column.column_name}`, async () => {
        const rows = await q(`UPDATE public.${identifier(column.table_name)} SET ${quoted}=${column.identity === 'a' ? 'DEFAULT' : quoted}
          WHERE ${identifier(primary(column.table_name))}=$1 RETURNING ${identifier(primary(column.table_name))}`, [ids[column.table_name]]);
        assert.equal(rows.length, 1);
      }, allowed ? null : '42501');
    }
    // Nontrivial writes, in addition to the exhaustive per-column authorization matrix.
    const changes = [ ['users', 'usr_phone', 'changed'], ['establishments', 'est_trade_name', 'Changed'],
      ['membership_requests', 'mrq_plan_price_eur', '20.00'], ['establishment_services', 'esv_available', false],
      ['credit_accounts', 'cac_balance', 1], ['routes', 'rte_name', 'Changed'], ['route_points', 'rpt_sort_order', 2],
      ['events', 'evt_title', 'Changed'], ['organized_rides', 'ord_title', 'Changed'], ['parking_blocks', 'pbl_capacity', 3],
      ['merchandise_products', 'mpr_name', 'Changed'], ...associations.map(([t, p]) => [t, `${p}_sort_order`, 3]) ];
    for (const [table, column, value] of changes) await check(`mutation/${column}`, async () => {
      if (table === 'membership_requests') await q(`UPDATE public.membership_requests SET mrq_plan_price_eur=$1,
        mrq_monthly_price_eur=$1 WHERE mrq_id=$2`, [value, ids[table]]);
      else await q(`UPDATE public.${identifier(table)} SET ${identifier(column)}=$1 WHERE ${identifier(primary(table))}=$2`, [value, ids[table]]);
      const [row] = await q(`SELECT ${identifier(column)} AS value FROM public.${identifier(table)} WHERE ${identifier(primary(table))}=$1`, [ids[table]]);
      assert.equal(row.value, value);
    });
    await check('mutation/reservation-cancellation', async () => {
      const rows = await q(`UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=$1,
        rsv_cancellation_origin='user',rsv_usr_cancelled_by_id=$2 WHERE rsv_id=$3 RETURNING rsv_status`, [instant, ids.users, ids.reservations]);
      assert.equal(rows[0].rsv_status, 'cancelled');
    });
    await check('identity/default-values-product', async () => {
      const [row] = await q('INSERT INTO public.merchandise_products DEFAULT VALUES RETURNING mpr_id,mpr_publication_status');
      assert.match(row.mpr_id, /^\d+$/); assert.equal(row.mpr_publication_status, 'draft');
    });
    await check('identity/explicit-default-product', async () => {
      const [row] = await q('INSERT INTO public.merchandise_products (mpr_publication_status) VALUES (DEFAULT) RETURNING mpr_id');
      assert.match(row.mpr_id, /^\d+$/);
    });
    for (const sequence of privileges.sequences) {
      const name = `public.${identifier(sequence.name)}`;
      await check(`sequence/nextval-denied/${sequence.name}`, () => q('SELECT nextval($1::regclass)', [name]), '42501');
      await check(`sequence/currval-denied/${sequence.name}`, () => q('SELECT currval($1::regclass)', [name]), '42501');
      await check(`sequence/setval-denied/${sequence.name}`, () => q('SELECT setval($1::regclass,900000000000000000)', [name]), '42501');
      await check(`sequence/read-denied/${sequence.name}`, () => q(`SELECT last_value FROM ${name}`), '42501');
      await check(`sequence/alter-denied/${sequence.name}`, () => q(`ALTER SEQUENCE ${name} RESTART WITH 900000000000000000`), '42501');
    }
    const metadataOperations = {
      select: 'SELECT version FROM public.schema_migrations',
      insert: "INSERT INTO public.schema_migrations (version) VALUES ('99999999999999')",
      update: "UPDATE public.schema_migrations SET version=version",
      delete: 'DELETE FROM public.schema_migrations',
      truncate: 'TRUNCATE public.schema_migrations',
      alter: 'ALTER TABLE public.schema_migrations ADD COLUMN acl_test_column TEXT',
      drop: 'DROP TABLE public.schema_migrations',
    };
    for (const [name, statement] of Object.entries(metadataOperations)) await check(`schema_migrations/${name}-denied`, () => q(statement), '42501');
    const schemaOperations = {
      create_table: 'CREATE TABLE public.acl_forbidden_table (id INTEGER)',
      create_sequence: 'CREATE SEQUENCE public.acl_forbidden_sequence',
      create_view: 'CREATE VIEW public.acl_forbidden_view AS SELECT 1 AS value',
      create_function: 'CREATE FUNCTION public.acl_forbidden_function() RETURNS integer LANGUAGE sql AS $$SELECT 1$$',
      create_schema: 'CREATE SCHEMA acl_forbidden_schema',
      alter_schema: 'ALTER SCHEMA public RENAME TO acl_forbidden_schema',
      drop_table: 'DROP TABLE public.operation_records',
      set_migrator_role: 'SET LOCAL ROLE caferacer_migrator',
    };
    for (const [name, statement] of Object.entries(schemaOperations)) await check(`schema/${name}-denied`, () => q(statement), '42501');
    for (const table of ['credit_accounts', 'users', 'membership_requests', 'routes', 'events', 'parking_blocks', 'reservations']) {
      await check(`row-lock/allowed/${table}`, () => q(`SELECT ${identifier(primary(table))} FROM public.${identifier(table)}
        WHERE ${identifier(primary(table))}=$1 FOR UPDATE`, [ids[table]]));
    }
    for (const table of ['files', 'memberships', 'membership_periods', 'credit_movements', 'operation_records', 'service_types']) {
      await check(`row-lock/no-update-privilege/${table}`, () => q(`SELECT ${identifier(primary(table))} FROM public.${identifier(table)}
        WHERE ${identifier(primary(table))}=$1 FOR UPDATE`, [ids[table]]), '42501');
    }
  } finally {
    await app.query('ROLLBACK').catch(() => {});
    await owner.query('ROLLBACK').catch(() => {});
    if (catalogueFixture) {
      await owner.query('BEGIN');
      const deleted = await owner.query('DELETE FROM public.service_types WHERE stp_id=$1 AND stp_name=$2 RETURNING stp_id',
        [catalogueFixture.stp_id, catalogueFixture.stp_name]);
      assert.equal(deleted.rowCount, 1, 'Catalogue fixture cleanup failed');
      await owner.query('COMMIT');
      cleanupCompleted = true;
    }
  }
  const summary = { total: cases.length, passed: cases.filter(c => c.passed).length, failed: cases.filter(c => !c.passed).length,
    realIdentityInserts: cases.filter(c => c.name.startsWith('insert/identity-without-sequence-grants/') && c.passed).length,
    columnUpdateChecks: cases.filter(c => c.name.startsWith('update/')).length,
    sequenceAccessRejections: cases.filter(c => c.name.startsWith('sequence/') && c.passed).length };
  const report = { summary, cases, isolation: { applicationWrites: 'All rolled back; one savepoint per test',
    catalogueFixture: 'One owner-committed read-only catalogue fixture, removed after application rollback', catalogueFixtureRemoved: cleanupCompleted },
  pending: ['State-dependent and end-user checks remain in backend services.',
    'SELECT FOR UPDATE on insert-only/read-only tables is intentionally denied; validate the proposed locking protocol before backend implementation.'] };
  if (summary.failed) {
    const error = new Error('Permission test failures; inspect evidence cases');
    error.validationResults = report;
    throw error;
  }
  return report;
}
