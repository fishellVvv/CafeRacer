import assert from 'node:assert/strict';

// Representative application operations, all in a reversible test transaction.
export async function validateApplicationOperations({ app }) {
  const cases = [];
  async function check(name, sql, values = [], expected) {
    const entry = { name, passed: false }; cases.push(entry);
    await app.query('SAVEPOINT permission_case');
    try {
      if (expected) await assert.rejects(() => app.query(sql, values), { code: expected });
      else await app.query(sql, values);
      entry.passed = true;
    } finally {
      await app.query('ROLLBACK TO SAVEPOINT permission_case');
      await app.query('RELEASE SAVEPOINT permission_case');
    }
  }
  try {
    await app.query('BEGIN');
    const { rows: [user] } = await app.query(`INSERT INTO public.users
      (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
      VALUES ('ACL fixture','Fixture','fixture','acl-fixture@example.invalid','not-a-real-hash') RETURNING usr_id`);
    assert.match(user.usr_id, /^[1-9]\d*$/u);
    const { rows: [account] } = await app.query('INSERT INTO public.credit_accounts (cac_usr_id) VALUES ($1) RETURNING cac_id,cac_balance', [user.usr_id]);
    assert.equal(account.cac_balance, 0);
    cases.push({ name: 'identity-inserts-without-sequence-grants', passed: true });
    await check('profile-update', 'UPDATE public.users SET usr_phone=$1 WHERE usr_id=$2', ['changed', user.usr_id]);
    await check('identity-update-denied', 'UPDATE public.users SET usr_id=DEFAULT WHERE usr_id=$1', [user.usr_id], '42501');
    await check('credit-owner-update-denied', 'UPDATE public.credit_accounts SET cac_usr_id=cac_usr_id WHERE cac_id=$1', [account.cac_id], '42501');
    await check('credit-balance-update', 'UPDATE public.credit_accounts SET cac_balance=1 WHERE cac_id=$1', [account.cac_id]);
    const { rows: [movement] } = await app.query(`INSERT INTO public.credit_movements
      (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_concept,cmv_amount,cmv_reason_type,cmv_comment,cmv_origin,cmv_usr_responsible_id,cmv_balance_after)
      VALUES ($1,now(),'admin_increase','credit','Fixture',1,'correction','Fixture','human',$2,1) RETURNING cmv_id`, [account.cac_id, user.usr_id]);
    await app.query(`INSERT INTO public.operation_records (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_cmv_id)
      VALUES (now(),'credit_increase','human',$1,$2)`, [user.usr_id, movement.cmv_id]);
    for (const table of ['credit_movements', 'operation_records']) {
      await check(`history-readable/${table}`, `SELECT * FROM public.${table}`);
      await check(`history-update-denied/${table}`, `UPDATE public.${table} SET ${table === 'credit_movements' ? 'cmv_concept=cmv_concept' : 'orc_occurred_at=orc_occurred_at'}`, [], '42501');
      await check(`history-delete-denied/${table}`, `DELETE FROM public.${table}`, [], '42501');
    }
    const { rows: [file] } = await app.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ('image','acl-fixture/image','fixture.png','image/png',0) RETURNING fil_id`);
    await check('unused-file-delete', 'DELETE FROM public.files WHERE fil_id=$1', [file.fil_id]);
    await check('catalogue-insert-denied', "INSERT INTO public.service_types (stp_name) VALUES ('Forbidden')", [], '42501');
    await check('sequence-access-denied', "SELECT nextval('public.users_usr_id_seq')", [], '42501');
    await check('migration-metadata-denied', 'SELECT * FROM public.schema_migrations', [], '42501');
    await check('schema-create-denied', 'CREATE TABLE public.acl_forbidden_table (id integer)', [], '42501');
    await check('schema-alter-denied', 'ALTER TABLE public.users ADD forbidden text', [], '42501');
    await check('truncate-denied', 'TRUNCATE public.users', [], '42501');
    await check('migrator-role-denied', 'SET LOCAL ROLE caferacer_migrator', [], '42501');
    await check('user-coordination-lock', 'SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE', [user.usr_id]);
    await check('membership-lock-denied', 'SELECT mbr_id FROM public.memberships FOR UPDATE', [], '42501');
  } finally { await app.query('ROLLBACK'); }
  return { summary: { total: cases.length, passed: cases.length, failed: 0 }, cases,
    isolation: 'BEGIN; SAVEPOINT per case; all fixture rows rolled back' };
}
