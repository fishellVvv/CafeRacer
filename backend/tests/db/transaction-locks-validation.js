import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { resultFile, writeResult, runCli } from '../../db/evidence.js';
import { readCatalog, verifyCatalog } from '../../db/verification.js';

async function main() {
  // Focal I00.2 validation, not backend services. Only local caferacer_test is allowed.
  // Run: node backend/tests/db/transaction-locks-validation.js preflight|run
  // All application sessions authenticate independently. No grants, SET ROLE, DDL,
  // migrations, advisory locks, application modules or external storage are used.
  // Fixtures must be committed to exercise visibility between independent sessions;
  // finally rolls back open transactions and deletes ONLY recorded fixture IDs.
  const mode = process.argv[2];
  assert.ok(['preflight', 'run'].includes(mode));
  const env = parseEnv(readFileSync(new URL('../../.env.dbmate.test', import.meta.url), 'utf8'));
  const appEnv = parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
  const ownerUrl = new URL(env.DATABASE_URL);
  assert.ok(['postgres:', 'postgresql:'].includes(ownerUrl.protocol));
  assert.equal(decodeURIComponent(ownerUrl.pathname), '/caferacer_test');
  assert.equal(decodeURIComponent(ownerUrl.username), 'caferacer_migrator');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(ownerUrl.hostname));
  assert.ok([...ownerUrl.searchParams.keys()].every(k => k === 'sslmode'));
  assert.equal(appEnv.PGUSER, 'caferacer_app');
  assert.ok(appEnv.PGPASSWORD, 'Missing private application password');
  const appUrl = new URL(ownerUrl);
  appUrl.username = 'caferacer_app';
  appUrl.password = encodeURIComponent(appEnv.PGPASSWORD);
  // PGDATABASE/PGHOST/PGPORT from the ordinary app env never select the test target.
  const owner = new pg.Client({ connectionString: ownerUrl.toString(), connectionTimeoutMillis: 5000,
    application_name: 'caferacer_i002_lock_owner' });
  const a = new pg.Client({ connectionString: appUrl.toString(), connectionTimeoutMillis: 5000,
    application_name: 'caferacer_i002_lock_a' });
  const b = new pg.Client({ connectionString: appUrl.toString(), connectionTimeoutMillis: 5000,
    application_name: 'caferacer_i002_lock_b' });
  const observer = new pg.Client({ connectionString: appUrl.toString(), connectionTimeoutMillis: 5000,
    application_name: 'caferacer_i002_lock_observer' });
  const clients = { owner, a, b, observer };
  for (const [name, client] of Object.entries(clients)) {
    assert.equal(client.connectionParameters.database, 'caferacer_test');
    assert.equal(client.connectionParameters.user, name === 'owner' ? 'caferacer_migrator' : 'caferacer_app');
  }
  const migrationUrl = new URL('../../db/migrations/20261105195930_initial_schema.sql', import.meta.url);
  const policyUrl = new URL('../../db/security/app-privileges.sql', import.meta.url);
  const evidenceUrl = resultFile('transaction-locks-validation');
  const digest = text => createHash('sha256').update(text).digest('hex');
  const migration = readFileSync(migrationUrl, 'utf8');
  const tables = [...migration.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
  assert.equal(tables.length, 23);
  const fixtureIds = new Map(tables.map(t => [t, new Set()]));
  const primaryKeys = new Map();
  const pids = {};
  const epoch = performance.now();
  const run = { mode, startedAt: new Date().toISOString(), scriptSha256: digest(readFileSync(new URL(import.meta.url))),
    migrationSha256: digest(migration), policySha256: digest(readFileSync(policyUrl)), cases: [] };
  const identifier = value => { assert.match(value, /^[a-z_][a-z_0-9]*$/); return `"${value}"`; };
  const q = async (client, sql, params) => (await client.query(sql, params)).rows;
  let currentCase;
  let fixturesStarted = false;
  let serial = 0;
  function event(session, action, details = {}) {
    currentCase.events.push({ sequence: currentCase.events.length + 1, ms: Math.round((performance.now() - epoch) * 1000) / 1000,
      session, action, ...details });
  }
  function remember(table, row) { fixtureIds.get(table).add(String(row[primaryKeys.get(table)])); }
  async function insert(client, table, values) {
    const entries = Object.entries(values);
    const [row] = await q(client, `INSERT INTO public.${identifier(table)} (${entries.map(([key]) => identifier(key)).join(',')})
      VALUES (${entries.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, entries.map(([, value]) => value));
    remember(table, row);
    return row;
  }
  async function begin(client) {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    assert.equal((await q(client, 'SHOW transaction_isolation'))[0].transaction_isolation, 'read committed');
  }
  function pending(session, label, sql, params, onSuccess) {
    const operation = { session, label, settled: false, started: performance.now() };
    event(session, `${label}/issued`);
    operation.promise = clients[session].query(sql, params).then(result => {
      operation.settled = true;
      if (onSuccess) onSuccess(result);
      event(session, `${label}/completed`, { rowCount: result.rowCount });
      return { result };
    }, error => {
      operation.settled = true;
      event(session, `${label}/error`, { code: error.code, constraint: error.constraint ?? null });
      return { error };
    });
    return operation;
  }
  async function finish(operation, expectedError = null) {
    const outcome = await operation.promise;
    if (expectedError) {
      assert.equal(outcome.error?.code, expectedError, `${operation.label}: expected SQLSTATE ${expectedError}`);
      return { error: { code: outcome.error.code, constraint: outcome.error.constraint } };
    }
    if (outcome.error) throw outcome.error;
    return outcome.result;
  }
  async function blocked(operation, blockerSession) {
    const deadline = performance.now() + 3000;
    while (performance.now() < deadline) {
      const [row] = await q(observer, `SELECT pid,state,wait_event_type,wait_event,pg_blocking_pids(pid) AS blockers
        FROM pg_stat_activity WHERE pid=$1`, [pids[operation.session]]);
      if (row?.blockers.includes(pids[blockerSession]) && row.wait_event_type === 'Lock') {
        assert.equal(operation.settled, false, 'Operation already settled instead of waiting');
        const locks = await q(observer, `SELECT locktype,mode,granted,relation::regclass::text AS relation
          FROM pg_locks WHERE pid=$1 AND (NOT granted OR relation IS NOT NULL)
          ORDER BY locktype,relation,mode`, [pids[operation.session]]);
        event('observer', 'blocking-confirmed', { operation: operation.label, waiter: operation.session,
          blocker: blockerSession, ...row, locks });
        currentCase.waits = (currentCase.waits ?? 0) + 1;
        return;
      }
      assert.equal(operation.settled, false, `${operation.label} settled before a lock wait was observed`);
      await delay(20);
    }
    throw new Error(`No observed lock wait for ${operation.label}`);
  }
  async function lock(session, table, pk, value, fields = pk) {
    const operation = pending(session, `lock/${table}`, `SELECT ${fields} FROM public.${identifier(table)}
      WHERE ${identifier(pk)}=$1 FOR NO KEY UPDATE`, [value]);
    const result = await finish(operation);
    assert.equal(result.rowCount, 1);
    return result.rows[0];
  }
  async function permissions() {
    return q(owner, `SELECT n.nspname AS schema,c.relname AS object,c.relkind AS kind,
      pg_get_userbyid(c.relowner) AS owner,c.relacl::text AS acl,
      coalesce(jsonb_agg(jsonb_build_object('column',a.attname,'acl',a.attacl::text)
        ORDER BY a.attnum) FILTER (WHERE a.attnum>0 AND NOT a.attisdropped),'[]'::jsonb) AS columns
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
      WHERE n.nspname='public' GROUP BY n.nspname,c.oid ORDER BY c.relname`);
  }
  async function emptyData() {
    const objects = await q(owner, `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND relkind IN ('r','p','v','m','f') ORDER BY relname`);
    assert.deepEqual(objects.map(r => r.relname), [...tables, 'schema_migrations', ...(objects.some(t => t.relname === 'http_sessions') ? ['http_sessions'] : []), ...(objects.some(t => t.relname === 'request_rate_limits') ? ['request_rate_limits'] : [])].sort());
    const counts = {};
    for (const table of tables) {
      counts[table] = Number((await q(owner, `SELECT count(*) AS n FROM public.${identifier(table)}`))[0].n);
      assert.equal(counts[table], 0, `Unexpected data remains in ${table}`);
    }
    verifyCatalog(await readCatalog(owner, tables));
    return counts;
  }
  async function membershipFixture() {
    await begin(a);
    const user = await insert(a, 'users', { usr_name: 'Lock fixture', usr_last_name: 'Fixture', usr_phone: 'before',
      usr_email: `locks-${++serial}@example.invalid`, usr_password_hash: 'not-a-real-hash', usr_administrative_role: 'general_administrator' });
    const account = await insert(a, 'credit_accounts', { cac_usr_id: user.usr_id });
    const request = await insert(a, 'membership_requests', { mrq_usr_id: user.usr_id, mrq_plan: 'monthly',
      mrq_requested_at: '2030-01-01T09:00Z', mrq_conditions_version: 1, mrq_accepted_version: 1,
      mrq_accepted_at: '2030-01-01T10:00Z', mrq_reference_date: '2030-01-01', mrq_plan_months: 1,
      mrq_plan_price_eur: '10.00', mrq_monthly_price_eur: '10.00', mrq_end_date: '2030-02-01', mrq_estimated_amount_eur: '10.00' });
    await a.query('COMMIT');
    return { user: user.usr_id, account: account.cac_id, request: request.mrq_id };
  }
  async function readMembership(session, fixture, label) {
    // Deliberately separate statement after the relevant lock has completed.
    const [state] = await q(clients[session], `SELECT
      (SELECT mrq_status FROM public.membership_requests WHERE mrq_id=$1) AS request_status,
      (SELECT count(*)::int FROM public.memberships WHERE mbr_usr_id=$2) AS memberships,
      (SELECT count(*)::int FROM public.membership_periods p JOIN public.memberships m ON m.mbr_id=p.mpe_mbr_id
        WHERE m.mbr_usr_id=$2) AS periods,
      (SELECT cac_balance FROM public.credit_accounts WHERE cac_id=$3) AS balance,
      (SELECT coalesce(sum(cmv_amount),0)::int FROM public.credit_movements WHERE cmv_cac_id=$3) AS allocated,
      (SELECT count(*)::int FROM public.operation_records WHERE orc_mbr_id IN
        (SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=$2)) AS audits`, [fixture.request, fixture.user, fixture.account]);
    event(session, label, { state });
    return state;
  }
  const beforeMembership = { request_status: 'pending', memberships: 0, periods: 0, balance: 0, allocated: 0, audits: 0 };
  const afterMembership = { request_status: 'confirmed', memberships: 1, periods: 1, balance: 1200, allocated: 1200, audits: 1 };
  async function writeFirstMembership(session, f) {
    const client = clients[session];
    // Fixed full-month fixture: 1,200 is the documented monthly allowance.
    // This is not a membership calendar, pricing or allocation service implementation.
    const member = await insert(client, 'memberships', { mbr_usr_id: f.user });
    const period = await insert(client, 'membership_periods', { mpe_mbr_id: member.mbr_id, mpe_mrq_id: f.request,
      mpe_plan: 'monthly', mpe_start_date: '2030-01-01', mpe_end_date: '2030-02-01' });
    await client.query(`UPDATE public.membership_requests SET mrq_status='confirmed',mrq_confirmed_at='2030-01-01T11:00Z',
      mrq_usr_confirmed_by_id=$1,mrq_confirmed_amount_eur=10.00 WHERE mrq_id=$2`, [f.user, f.request]);
    await client.query('UPDATE public.credit_accounts SET cac_balance=1200 WHERE cac_id=$1', [f.account]);
    await insert(client, 'credit_movements', { cmv_cac_id: f.account, cmv_occurred_at: '2030-01-01T11:00Z',
      cmv_operation_type: 'membership_allocation', cmv_direction: 'credit', cmv_concept: 'Full-month lock fixture',
      cmv_amount: 1200, cmv_origin: 'human', cmv_usr_responsible_id: f.user, cmv_mpe_id: period.mpe_id,
      cmv_allocation_month: '2030-01-01', cmv_balance_after: 1200 });
    await insert(client, 'operation_records', { orc_occurred_at: '2030-01-01T11:00Z', orc_operation_type: 'confirm_membership',
      orc_origin: 'human', orc_usr_responsible_id: f.user, orc_mbr_id: member.mbr_id });
    await client.query("UPDATE public.users SET usr_phone='after' WHERE usr_id=$1", [f.user]);
    event(session, 'first-membership-fixture-written');
  }
  function assertLockOrder(session) {
    const acquired = currentCase.events.filter(e => e.session === session && /^lock\/.*\/completed$/.test(e.action)).map(e => e.action);
    assert.deepEqual(acquired, ['lock/users/completed', 'lock/membership_requests/completed', 'lock/credit_accounts/completed']);
    const account = currentCase.events.find(e => e.session === session && e.action === 'lock/credit_accounts/completed');
    const coverage = currentCase.events.find(e => e.session === session && e.action === 'read-after-all-locks');
    assert.ok(coverage.sequence > account.sequence);
  }
  async function membershipUserWait(commitHolder) {
    const fixture = await membershipFixture();
    await begin(a); await begin(b);
    await lock('a', 'users', 'usr_id', fixture.user);
    await lock('a', 'membership_requests', 'mrq_id', fixture.request);
    await lock('a', 'credit_accounts', 'cac_id', fixture.account);
    assert.deepEqual(await readMembership('a', fixture, 'read-after-all-locks'), beforeMembership);
    const [initial] = await q(b, `SELECT
      (SELECT mrq_status FROM public.membership_requests WHERE mrq_id=$1) AS request_status,
      (SELECT count(*)::int FROM public.memberships WHERE mbr_usr_id=$2) AS memberships`, [fixture.request, fixture.user]);
    assert.deepEqual(initial, { request_status: 'pending', memberships: 0 });
    event('b', 'initial-observation-not-used-for-decisions', { state: initial });
    const operation = pending('b', 'lock/users', 'SELECT usr_id,usr_phone FROM public.users WHERE usr_id=$1 FOR NO KEY UPDATE', [fixture.user]);
    await blocked(operation, 'a');
    await writeFirstMembership('a', fixture);
    await a.query(commitHolder ? 'COMMIT' : 'ROLLBACK');
    event('a', commitHolder ? 'commit' : 'rollback');
    const user = (await finish(operation)).rows[0];
    assert.equal(user.usr_phone, commitHolder ? 'after' : 'before');
    await lock('b', 'membership_requests', 'mrq_id', fixture.request);
    await lock('b', 'credit_accounts', 'cac_id', fixture.account);
    const fresh = await readMembership('b', fixture, 'read-after-all-locks');
    assert.deepEqual(fresh, commitHolder ? afterMembership : beforeMembership);
    if (!commitHolder) await writeFirstMembership('b', fixture);
    else event('b', 'already-confirmed-no-duplicate-effects');
    await b.query('COMMIT');
    event('b', 'commit');
    assert.deepEqual(await readMembership('observer', fixture, 'final-state'), afterMembership);
    assertLockOrder('a'); assertLockOrder('b');
    currentCase.result = { holder: commitHolder ? 'committed' : 'rolled-back', reread: fresh, final: afterMembership,
      directMembershipOrPeriodLocks: false };
  }
  async function membershipAccountWait() {
    const fixture = await membershipFixture();
    await begin(a); await begin(b);
    // Account-only participant models the coordination point of the periodic credit
    // process, which has no new coverage to allocate in this initially empty fixture.
    await lock('a', 'credit_accounts', 'cac_id', fixture.account);
    await lock('b', 'users', 'usr_id', fixture.user);
    await lock('b', 'membership_requests', 'mrq_id', fixture.request);
    const operation = pending('b', 'lock/credit_accounts', 'SELECT cac_id FROM public.credit_accounts WHERE cac_id=$1 FOR NO KEY UPDATE', [fixture.account]);
    await blocked(operation, 'a');
    assert.equal(currentCase.events.some(e => e.session === 'b' && e.action === 'read-after-all-locks'), false);
    await a.query('COMMIT'); event('a', 'commit-account-only-participant');
    await finish(operation);
    assert.deepEqual(await readMembership('b', fixture, 'read-after-all-locks'), beforeMembership);
    await writeFirstMembership('b', fixture);
    await b.query('COMMIT'); event('b', 'commit');
    assert.deepEqual(await readMembership('observer', fixture, 'final-state'), afterMembership);
    assertLockOrder('b');
    currentCase.result = { final: afterMembership, waitedOnAccountBeforeReadingCoverage: true };
  }

  const deleteFileSql = `DELETE FROM public.files f WHERE f.fil_id=$1 AND $2::boolean
    AND NOT EXISTS (SELECT 1 FROM public.establishment_images WHERE esi_fil_id=f.fil_id)
    AND NOT EXISTS (SELECT 1 FROM public.route_images WHERE rti_fil_id=f.fil_id)
    AND NOT EXISTS (SELECT 1 FROM public.event_images WHERE evi_fil_id=f.fil_id)
    AND NOT EXISTS (SELECT 1 FROM public.organized_ride_images WHERE ori_fil_id=f.fil_id)
    AND NOT EXISTS (SELECT 1 FROM public.merchandise_product_images WHERE mpi_fil_id=f.fil_id)
    AND NOT EXISTS (SELECT 1 FROM public.routes WHERE rte_fil_gpx_id=f.fil_id)
    RETURNING fil_id`;
  const paths = [
    { table: 'establishment_images', prefix: 'esi', resource: 'est', parent: 'establishments' },
    { table: 'route_images', prefix: 'rti', resource: 'rte', parent: 'routes' },
    { table: 'event_images', prefix: 'evi', resource: 'evt', parent: 'events' },
    { table: 'organized_ride_images', prefix: 'ori', resource: 'ord', parent: 'organized_rides' },
    { table: 'merchandise_product_images', prefix: 'mpi', resource: 'mpr', parent: 'merchandise_products' },
    { table: 'routes', prefix: 'rte', resource: null, parent: 'routes' },
  ];
  async function contentFixtures() {
    await begin(a);
    const est = await insert(a, 'establishments', { est_trade_name: 'Lock fixture', est_address: 'Fixture', est_active: false });
    const route = await insert(a, 'routes', { rte_name: 'Lock fixture', rte_difficulty: 'easy', rte_route_type: 'circular', rte_publication_status: 'unpublished' });
    const eventRow = await insert(a, 'events', { evt_est_id: est.est_id, evt_title: 'Fixture', evt_description: 'Fixture',
      evt_starts_at: '2030-03-01T12:00Z', evt_expected_end_at: '2030-03-01T13:00Z', evt_access_mode: 'informational',
      evt_publication_status: 'unpublished', evt_cancelled: false });
    const ride = await insert(a, 'organized_rides', { ord_est_id: est.est_id, ord_rte_id: route.rte_id, ord_title: 'Fixture',
      ord_meeting_point: 'Fixture', ord_starts_at: '2030-03-01T12:00Z', ord_expected_end_at: '2030-03-01T13:00Z',
      ord_capacity: 1, ord_credit_cost: 0, ord_registration_starts_at: '2030-02-01T12:00Z',
      ord_registration_ends_at: '2030-03-01T12:00Z', ord_publication_status: 'unpublished', ord_cancelled: false });
    const product = await insert(a, 'merchandise_products', { mpr_publication_status: 'draft' });
    await a.query('COMMIT');
    return { establishments: est.est_id, routes: route.rte_id, events: eventRow.evt_id,
      organized_rides: ride.ord_id, merchandise_products: product.mpr_id };
  }
  async function fileFixture(gpx = false) {
    await begin(a);
    const file = await insert(a, 'files', { fil_file_kind: gpx ? 'gpx' : 'image', fil_storage_locator: `lock-fixture/${++serial}`,
      fil_original_name: gpx ? 'fixture.gpx' : 'fixture.png', fil_mime_type: gpx ? 'application/gpx+xml' : 'image/png', fil_size_bytes: 0 });
    await a.query('COMMIT');
    return file.fil_id;
  }
  function linkOperation(session, path, parents, file) {
    if (path.resource === null) return pending(session, 'reference/routes.rte_fil_gpx_id',
      'UPDATE public.routes SET rte_fil_gpx_id=$1 WHERE rte_id=$2 RETURNING rte_id', [file, parents.routes]);
    const values = [parents[path.parent], file, false, ++serial];
    return pending(session, `reference/${path.table}`, `INSERT INTO public.${identifier(path.table)}
      (${identifier(`${path.prefix}_${path.resource}_id`)},${identifier(`${path.prefix}_fil_id`)},
       ${identifier(`${path.prefix}_is_primary`)},${identifier(`${path.prefix}_sort_order`)})
      VALUES ($1,$2,$3,$4) RETURNING ${identifier(`${path.prefix}_id`)}`, values,
    result => { for (const row of result.rows) remember(path.table, row); });
  }
  async function fileState(file) {
    const [state] = await q(observer, `SELECT
      (SELECT count(*)::int FROM public.files WHERE fil_id=$1) AS files,
      ((SELECT count(*) FROM public.establishment_images WHERE esi_fil_id=$1)
       +(SELECT count(*) FROM public.route_images WHERE rti_fil_id=$1)
       +(SELECT count(*) FROM public.event_images WHERE evi_fil_id=$1)
       +(SELECT count(*) FROM public.organized_ride_images WHERE ori_fil_id=$1)
       +(SELECT count(*) FROM public.merchandise_product_images WHERE mpi_fil_id=$1)
       +(SELECT count(*) FROM public.routes WHERE rte_fil_gpx_id=$1))::int AS references`, [file]);
    return state;
  }
  async function fileRace(path, parents, referenceFirst) {
    const file = await fileFixture(path.resource === null);
    await begin(a); await begin(b);
    if (referenceFirst) {
      assert.equal((await finish(linkOperation('a', path, parents, file))).rowCount, 1);
      const deletion = pending('b', 'conditional-delete', deleteFileSql, [file, true]);
      await blocked(deletion, 'a');
      await a.query('COMMIT'); event('a', 'commit-reference');
      const failure = await finish(deletion, '23503');
      await b.query('ROLLBACK'); event('b', 'rollback-after-fk-error');
      await begin(b);
      const retry = await b.query(deleteFileSql, [file, true]);
      assert.equal(retry.rowCount, 0, 'Fresh conditional delete must see this reference');
      await b.query('COMMIT');
      assert.deepEqual(await fileState(file), { files: 1, references: 1 });
      currentCase.result = { error: failure.error, retryDeletedRows: retry.rowCount, final: { files: 1, references: 1 } };
    } else {
      const deleted = await a.query(deleteFileSql, [file, true]);
      assert.equal(deleted.rowCount, 1);
      const association = linkOperation('b', path, parents, file);
      await blocked(association, 'a');
      await a.query('COMMIT'); event('a', 'commit-deletion');
      const failure = await finish(association, '23503');
      await b.query('ROLLBACK'); event('b', 'rollback-after-fk-error');
      assert.deepEqual(await fileState(file), { files: 0, references: 0 });
      currentCase.result = { deletedRows: deleted.rowCount, error: failure.error, final: { files: 0, references: 0 } };
    }
  }
  async function twoCleaners() {
    const file = await fileFixture();
    await begin(a); await begin(b);
    // Eligibility is fictitious provider metadata in this SQL-only fixture. This
    // guard check is not a verification of Blob age retrieval or physical deletion.
    assert.equal((await a.query(deleteFileSql, [file, false])).rowCount, 0);
    const first = await a.query(deleteFileSql, [file, true]);
    assert.equal(first.rowCount, 1);
    const second = pending('b', 'second-conditional-delete', deleteFileSql, [file, true]);
    await blocked(second, 'a');
    await a.query('COMMIT'); event('a', 'commit-first-cleaner');
    const result = await finish(second);
    assert.equal(result.rowCount, 0);
    await b.query('COMMIT'); event('b', 'commit-second-cleaner');
    assert.deepEqual(await fileState(file), { files: 0, references: 0 });
    currentCase.result = { eligibilityFalseDeletedRows: 0, firstDeletedRows: 1, secondDeletedRows: 0,
      totalCommittedDeletions: 1, final: { files: 0, references: 0 } };
  }
  async function test(name, operation) {
    currentCase = { name, events: [] };
    run.cases.push(currentCase);
    try { await operation(); currentCase.passed = true; }
    catch (error) { currentCase.passed = false; throw error; }
  }
  async function cleanup() {
    await Promise.allSettled([a.query('ROLLBACK'), b.query('ROLLBACK')]);
    await owner.query('ROLLBACK');
    await owner.query('BEGIN');
    try {
      const deleted = {};
      for (const table of [...tables].reverse()) {
        const ids = [...fixtureIds.get(table)];
        if (ids.length) deleted[table] = (await owner.query(`DELETE FROM public.${identifier(table)}
          WHERE ${identifier(primaryKeys.get(table))}=ANY($1::bigint[])`, [ids])).rowCount;
      }
      await owner.query('COMMIT');
      run.cleanup = { method: 'Delete only recorded fixture IDs in reverse dependency order; no CASCADE or TRUNCATE', deleted };
    } catch (error) { await owner.query('ROLLBACK'); throw error; }
  }

  try {
    run.connections = {};
    for (const [name, client] of Object.entries(clients)) {
      await client.connect();
      await client.query("SET statement_timeout='10s'");
      await client.query("SET lock_timeout='5s'");
      const [identity] = await q(client, `SELECT current_database() AS database,current_user AS role,
        current_setting('server_version') AS version,pg_backend_pid() AS pid`);
      assert.equal(identity.database, 'caferacer_test');
      assert.equal(identity.role, name === 'owner' ? 'caferacer_migrator' : 'caferacer_app');
      assert.match(identity.version, /^18\./);
      run.connections[name] = identity; pids[name] = identity.pid;
    }
    assert.equal(new Set(Object.values(pids)).size, 4);
    run.rowsBefore = await emptyData();
    run.aclBefore = digest(JSON.stringify(await permissions()));
    run.protectedTables = await q(owner, `SELECT c.relname AS table_name,
      has_any_column_privilege('caferacer_app',c.oid,'UPDATE') AS update
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=ANY($1) ORDER BY c.relname`,
    [['memberships', 'membership_periods', 'files', 'credit_movements', 'operation_records']]);
    for (const table of run.protectedTables) assert.equal(table.update, false, table.table_name);
    for (const table of tables) {
      const [key] = await q(owner, `SELECT a.attname FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
        JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=$1 AND a.attidentity='a'`, [table]);
      primaryKeys.set(table, key.attname);
    }
    if (mode === 'run') {
      fixturesStarted = true;
      await test('membership/user-wait-holder-commit-first-activation', () => membershipUserWait(true));
      await test('membership/user-wait-holder-rollback-first-activation', () => membershipUserWait(false));
      await test('membership/account-wait-before-coverage-read', membershipAccountWait);
      const parents = await contentFixtures();
      for (const path of paths) {
        await test(`files/${path.table}/reference-first`, () => fileRace(path, parents, true));
        await test(`files/${path.table}/delete-first`, () => fileRace(path, parents, false));
      }
      await test('files/two-cleaners-one-file', twoCleaners);
    }
    run.passed = true;
  } catch (error) {
    run.passed = false;
    run.error = { code: error.code ?? 'LOCAL_ERROR', constraint: error.constraint ?? null,
      message: error instanceof assert.AssertionError || !error.code ? error.message : 'Database operation failed; details withheld' };
    process.exitCode = 1;
  } finally {
    try {
      if (fixturesStarted) await cleanup();
      if (run.rowsBefore) {
        run.rowsAfter = await emptyData();
        run.aclAfter = digest(JSON.stringify(await permissions()));
        assert.equal(run.aclAfter, run.aclBefore, 'Database object privileges changed');
        assert.equal(digest(readFileSync(migrationUrl)), run.migrationSha256);
        assert.equal(digest(readFileSync(policyUrl)), run.policySha256);
        run.permissionsAndSourcesUnchanged = true;
      }
    } catch (error) {
      run.passed = false; process.exitCode = 1;
      run.cleanupError = { code: error.code ?? 'LOCAL_ERROR', message: error instanceof assert.AssertionError || !error.code
        ? error.message : 'Cleanup/verification failed; details withheld' };
    }
    await Promise.allSettled(Object.values(clients).map(client => client.end()));
    run.finishedAt = new Date().toISOString();
    run.summary = { cases: run.cases.length, passed: run.cases.filter(c => c.passed).length,
      failed: run.cases.filter(c => !c.passed).length,
      observedLockWaits: run.cases.reduce((n, c) => n + (c.waits ?? 0), 0),
      expectedForeignKeyErrors: run.cases.filter(c => c.result?.error?.code === '23503').length,
      functionalRowsRemaining: run.rowsAfter ? Object.values(run.rowsAfter).reduce((n, count) => n + count, 0) : null };
    run.limits = ['Fixed fictitious full-month membership data; not complete business services or authorization tests.',
      'File age eligibility is fictitious input; no Blob metadata, bytes or physical cleanup are accessed.',
      'Observed schedules do not prove the complete global deadlock/locking protocol.'];
    writeResult(evidenceUrl, { database: 'caferacer_test',
      scope: 'Membership row coordination and file-reference/delete races only', ...run });
    console.log(JSON.stringify({ mode, passed: run.passed, summary: run.summary,
      error: run.error, cleanupError: run.cleanupError }, null, 2));
  }

}

await runCli(import.meta.url, main, 'transaction-locks-validation');
