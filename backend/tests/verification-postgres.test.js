import process from 'node:process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readCatalog, readPrivileges, verifyCatalog, verifyPrivileges } from '../db/verification.js';
import { PostgresSandbox } from './support/postgres-sandbox.js';
import { validateApplicationOperations } from './db/app-privileges-validation.js';

// Smoke checks for the local procedures; no reconstruction or catalogue mutations.
describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== '1')('PostgreSQL structures and relevant application privileges', () => {
  let db;
  beforeAll(async () => { db = await new PostgresSandbox().open(); });
  afterAll(async () => {
    try { if (db?.before) await db.verifyRestored({ registeredUsers: true }); }
    finally { if (db) await db.close(); }
  });
  it('recognizes functional and technical migrations and required structures', async () => {
    const catalog = await readCatalog(db.owner, Object.keys(db.before.data));
    expect(verifyCatalog(catalog)).toMatchObject({ tables: 23, columns: 210, foreignKeys: 51, exclusions: 2 });
  });
  it('checks protected identities, ownership, histories and infrastructure access', async () => {
    verifyPrivileges(await readPrivileges(db.owner));
    await validateApplicationOperations({ app: db.application });
  });
  it('enforces representative PK, FK, NULL, unique, XOR, CHECK and temporal exclusions', async () => {
    const owner = db.owner;
    async function rejected(sql, values, code) {
      await owner.query('SAVEPOINT invalid_case');
      try { await expect(owner.query(sql, values)).rejects.toMatchObject({ code }); }
      finally { await owner.query('ROLLBACK TO SAVEPOINT invalid_case'); }
    }
    await owner.query('BEGIN');
    try {
      const { rows: [user] } = await owner.query(`INSERT INTO public.users (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ('SQL fixture','Fixture','fixture','sql-fixture@example.test','not-a-real-hash') RETURNING usr_id`);
      const { rows: [est] } = await owner.query("INSERT INTO public.establishments (est_trade_name,est_address,est_active) VALUES ('SQL fixture','Fictitious',false) RETURNING est_id");
      const { rows: [account] } = await owner.query('INSERT INTO public.credit_accounts (cac_usr_id) VALUES ($1) RETURNING cac_id', [user.usr_id]);
      await owner.query('INSERT INTO public.credit_accounts (cac_est_id) VALUES ($1)', [est.est_id]);
      await rejected(`INSERT INTO public.users (usr_id,usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash) OVERRIDING SYSTEM VALUE
        VALUES ($1,'Duplicate','Fixture','fixture','other@example.test','not-a-real-hash')`, [user.usr_id], '23505');
      await rejected('UPDATE public.users SET usr_name=NULL WHERE usr_id=$1', [user.usr_id], '23502');
      await rejected('UPDATE public.credit_accounts SET cac_usr_id=$1 WHERE cac_id=$2', ['9223372036854775807', account.cac_id], '23503');
      await rejected(`INSERT INTO public.users (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ('Duplicate','Fixture','fixture','SQL-FIXTURE@EXAMPLE.TEST','not-a-real-hash')`, [], '23505');
      await rejected('INSERT INTO public.credit_accounts DEFAULT VALUES', [], '23514');
      await rejected('INSERT INTO public.credit_accounts (cac_usr_id,cac_est_id) VALUES ($1,$2)', [user.usr_id, est.est_id], '23514');
      await rejected('UPDATE public.credit_accounts SET cac_balance=-1 WHERE cac_id=$1', [account.cac_id], '23514');
      const imagePath = `uploads/${randomUUID()}`;
      const variantInsert = `INSERT INTO public.files
        (fil_file_kind,fil_mime_type,fil_original_name,fil_storage_locator,fil_size_bytes,fil_width,fil_height,
         fil_thumbnail_storage_locator,fil_thumbnail_size_bytes,fil_thumbnail_width,fil_thumbnail_height)
        VALUES ($1,$2,'test',$3,100,$4,100,$5,$6,$7,100)`;
      const validImage = ['image', 'image/webp', `${imagePath}/large.webp`, 500, `${imagePath}/thumbnail.webp`, 100, 500];
      for (const [index, invalid] of [[0, 'gpx'], [1, 'image/png'], [3, null], [3, 1921], [4, null],
        [4, `uploads/${randomUUID()}/thumbnail.webp`], [5, 4194305], [6, 641]]) {
        const values = [...validImage];
        values[index] = invalid;
        await rejected(variantInsert, values, '23514');
      }
      await owner.query(variantInsert, validImage);
      const { rows: [membership] } = await owner.query('INSERT INTO public.memberships (mbr_usr_id) VALUES ($1) RETURNING mbr_id', [user.usr_id]);
      const { rows: requests } = await owner.query(`INSERT INTO public.membership_requests
        (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_confirmed_at,mrq_usr_confirmed_by_id,
         mrq_conditions_version,mrq_accepted_version,mrq_accepted_at,mrq_reference_date,mrq_end_date,
         mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_confirmed_amount_eur)
        SELECT $1,'monthly','confirmed','2030-01-01T12:00Z','2030-01-01T12:00Z',$1,
          1,1,'2030-01-01T12:00Z','2030-01-01','2030-03-01',1,10,10,10 FROM generate_series(1,2) RETURNING mrq_id`, [user.usr_id]);
      const period = `INSERT INTO public.membership_periods (mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date) VALUES ($1,$2,'monthly',$3,$4)`;
      await owner.query(period, [membership.mbr_id, requests[0].mrq_id, '2030-01-01', '2030-02-01']);
      await rejected(period, [membership.mbr_id, requests[1].mrq_id, '2030-01-01', '2030-02-01'], '23P01');
      await owner.query(period, [membership.mbr_id, requests[1].mrq_id, '2030-02-01', '2030-03-01']);
      const parking = `INSERT INTO public.parking_blocks (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled) VALUES ($1,$2,$3,2,0,$4)`;
      await owner.query(parking, [est.est_id, '2030-03-01T12:00Z', '2030-03-01T13:00Z', false]);
      await rejected(parking, [est.est_id, '2030-03-01T12:30Z', '2030-03-01T13:30Z', false], '23P01');
      await owner.query(parking, [est.est_id, '2030-03-01T13:00Z', '2030-03-01T14:00Z', false]);
      await owner.query(parking, [est.est_id, '2030-03-01T12:30Z', '2030-03-01T13:30Z', true]);
    } finally { await owner.query('ROLLBACK'); }
  });

  // Partial SQL mechanism checks, not membership or file services.
  async function blocked(blocker, waiter) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const { rows: [state] } = await db.owner.query('SELECT $1::int=ANY(pg_blocking_pids($2::int)) AS blocked', [blocker, waiter]);
      if (state.blocked) return;
      await delay(10);
    }
    throw new Error('Expected PostgreSQL row-lock wait was not observed');
  }
  it('coordinates a first membership through the user row and rereads after a real lock wait', async () => {
    const a = db.application, b = new pg.Client(db.config.app);
    let userId, accountId, membershipId;
    try {
      await b.connect();
      const { rows: [user] } = await db.owner.query(`INSERT INTO public.users (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
        VALUES ('Lock fixture','Fixture','fixture',$1,'not-a-real-hash') RETURNING usr_id`, [`locks-${randomUUID()}@example.test`]);
      userId = user.usr_id;
      accountId = (await db.owner.query('INSERT INTO public.credit_accounts (cac_usr_id) VALUES ($1) RETURNING cac_id', [userId])).rows[0].cac_id;
      const aPID = (await a.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const bPID = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      await a.query('BEGIN ISOLATION LEVEL READ COMMITTED'); await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      const lock = 'SELECT usr_id FROM public.users WHERE usr_id=$1 FOR NO KEY UPDATE';
      await a.query(lock, [userId]);
      expect((await a.query('SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=$1', [userId])).rows).toEqual([]);
      await a.query('SELECT cac_id FROM public.credit_accounts WHERE cac_id=$1 FOR NO KEY UPDATE', [accountId]);
      const waiting = b.query(lock, [userId]).then(result => ({ result }), error => ({ error }));
      await blocked(aPID, bPID);
      membershipId = (await a.query('INSERT INTO public.memberships (mbr_usr_id) VALUES ($1) RETURNING mbr_id', [userId])).rows[0].mbr_id;
      await a.query('COMMIT');
      expect((await waiting).result?.rows).toEqual([{ usr_id: userId }]);
      await b.query('SELECT cac_id FROM public.credit_accounts WHERE cac_id=$1 FOR NO KEY UPDATE', [accountId]);
      expect((await b.query('SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=$1', [userId])).rows).toEqual([{ mbr_id: membershipId }]);
    } finally {
      await a.query('ROLLBACK'); await b.query('ROLLBACK').catch(() => {}); await b.end();
      await db.owner.query('DELETE FROM public.memberships WHERE mbr_id=$1', [membershipId]);
      await db.owner.query('DELETE FROM public.credit_accounts WHERE cac_id=$1', [accountId]);
      await db.owner.query('DELETE FROM public.users WHERE usr_id=$1', [userId]);
    }
  });
  it('preserves a concurrent file association when a conditioned deletion waits on its FK', async () => {
    const a = db.application, b = new pg.Client(db.config.app);
    let fileId, estId, accountId, imageId;
    try {
      await b.connect();
      estId = (await db.owner.query("INSERT INTO public.establishments (est_trade_name,est_address,est_active) VALUES ('File lock fixture','Fictitious',false) RETURNING est_id")).rows[0].est_id;
      accountId = (await db.owner.query('INSERT INTO public.credit_accounts (cac_est_id) VALUES ($1) RETURNING cac_id', [estId])).rows[0].cac_id;
      fileId = (await db.owner.query(`INSERT INTO public.files (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
        VALUES ('image',$1,'fixture.png','image/png',0) RETURNING fil_id`, [`locks/${randomUUID()}`])).rows[0].fil_id;
      const aPID = (await a.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const bPID = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      await a.query('BEGIN ISOLATION LEVEL READ COMMITTED'); await b.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      imageId = (await a.query('INSERT INTO public.establishment_images (esi_est_id,esi_fil_id,esi_is_primary,esi_sort_order) VALUES ($1,$2,true,0) RETURNING esi_id', [estId, fileId])).rows[0].esi_id;
      const deletion = b.query(`DELETE FROM public.files f WHERE f.fil_id=$1
        AND NOT EXISTS (SELECT 1 FROM public.establishment_images WHERE esi_fil_id=f.fil_id)
        AND NOT EXISTS (SELECT 1 FROM public.route_images WHERE rti_fil_id=f.fil_id)
        AND NOT EXISTS (SELECT 1 FROM public.event_images WHERE evi_fil_id=f.fil_id)
        AND NOT EXISTS (SELECT 1 FROM public.organized_ride_images WHERE ori_fil_id=f.fil_id)
        AND NOT EXISTS (SELECT 1 FROM public.merchandise_product_images WHERE mpi_fil_id=f.fil_id)
        AND NOT EXISTS (SELECT 1 FROM public.routes WHERE rte_fil_gpx_id=f.fil_id)`, [fileId]).then(result => ({ result }), error => ({ error }));
      await blocked(aPID, bPID); await a.query('COMMIT');
      expect((await deletion).error).toMatchObject({ code: '23503' });
      await b.query('ROLLBACK');
      expect((await a.query('SELECT fil_id FROM public.files WHERE fil_id=$1', [fileId])).rows).toEqual([{ fil_id: fileId }]);
      expect((await a.query('SELECT esi_id FROM public.establishment_images WHERE esi_fil_id=$1', [fileId])).rows).toEqual([{ esi_id: imageId }]);
    } finally {
      await a.query('ROLLBACK'); await b.query('ROLLBACK').catch(() => {}); await b.end();
      await db.owner.query('DELETE FROM public.establishment_images WHERE esi_id=$1', [imageId]);
      await db.owner.query('DELETE FROM public.files WHERE fil_id=$1', [fileId]);
      await db.owner.query('DELETE FROM public.credit_accounts WHERE cac_id=$1', [accountId]);
      await db.owner.query('DELETE FROM public.establishments WHERE est_id=$1', [estId]);
    }
  });
});
