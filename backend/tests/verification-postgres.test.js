import { readFileSync } from 'node:fs';
import process from 'node:process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readCatalog, readPrivileges, verifyCatalog, verifyPrivileges, verifyMinimalDemo } from '../db/verification.js';
import { integrationEvidence } from './support/integration-evidence.js';
import { PostgresSandbox } from './support/postgres-sandbox.js';
import { resultFile } from '../db/evidence.js';

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== '1')('independent verification contract against PostgreSQL', () => {
  let db, catalog, privileges, evidence;
  const sql = readFileSync(new URL('../db/migrations/20261105195930_initial_schema.sql', import.meta.url), 'utf8');
  const tables = [...sql.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m => m[1]);
  const changed = value => typeof value === 'boolean' ? !value : Array.isArray(value)
    ? [...value, 'unexpected'] : typeof value === 'number' ? value + 1 : String(value) + ' changed';

  beforeAll(async () => {
    evidence = integrationEvidence(resultFile('verification-contract'), [
      ['contract', new URL('../db/verification-contract.js', import.meta.url)],
      ['verifier', new URL('../db/verification.js', import.meta.url)],
    ]);
    await evidence.check('safe empty test database and independently approved references', async () => {
      db = new PostgresSandbox(); await db.open();
      catalog = await readCatalog(db.owner, tables);
      privileges = await readPrivileges(db.owner, tables);
      expect(verifyCatalog(catalog)).toMatchObject({ tables: 23, columns: 206, foreignKeys: 51 });
      verifyPrivileges(privileges);
    });
  });
  afterAll(async () => {
    try {
      if (db?.before) {
        await db.application.query('ROLLBACK'); await db.owner.query('ROLLBACK');
        evidence.run.database = await db.verifyRestored();
      }
    } finally { if (db) await db.close(); evidence?.save(); }
  });
  const check = (name, operation) => it(name, () => evidence.check(name, operation));

  for (const key of ['columns', 'constraints', 'indexes', 'migrations', 'extensions']) {
    check(`rejects changed fields and missing entries in ${key} (in-memory mutation of real catalogue)`, () => {
      for (const field of Object.keys(catalog[key][0])) {
        const copy = structuredClone(catalog);
        copy[key][0][field] = changed(copy[key][0][field]);
        expect(() => verifyCatalog(copy)).toThrow();
      }
      const copy = structuredClone(catalog); copy[key].pop();
      expect(() => verifyCatalog(copy)).toThrow();
      if (key === 'constraints') for (const kind of ['c', 'f', 'x', 'u', 'p']) {
        const copy = structuredClone(catalog);
        copy.constraints.find(row => row.kind === kind).definition += ' changed';
        expect(() => verifyCatalog(copy)).toThrow();
      }
    });
  }
  for (const key of ['columns', 'tables', 'sequences', 'roles', 'scope', 'defaultPrivileges']) {
    check(`rejects changed effective ${key} (in-memory mutation of real privileges)`, () => {
      const row = Array.isArray(privileges[key]) ? privileges[key][0] : privileges[key];
      if (!row) {
        const copy = structuredClone(privileges); copy[key].push({ unexpected: true });
        expect(() => verifyPrivileges(copy)).toThrow();
      } else for (const field of Object.keys(row)) {
        const copy = structuredClone(privileges);
        const target = Array.isArray(copy[key]) ? copy[key][0] : copy[key];
        target[field] = changed(target[field]);
        expect(() => verifyPrivileges(copy)).toThrow();
      }
    });
  }
  check('detects actual constraint and index drift within rolled-back test transactions', async () => {
    for (const sql of [
      'ALTER TABLE public.credit_accounts DROP CONSTRAINT cac_balance_range',
      'CREATE INDEX evidence_policy_drift ON public.establishments (est_address)',
    ]) {
      await db.owner.query('BEGIN');
      try {
        await db.owner.query(sql);
        const actual = await readCatalog(db.owner, tables);
        expect(() => verifyCatalog(actual)).toThrow();
      } finally { await db.owner.query('ROLLBACK'); }
    }
    verifyCatalog(await readCatalog(db.owner, tables));
  });
  check('detects actual unauthorized ACL drift within a rolled-back test transaction', async () => {
    await db.owner.query('BEGIN');
    try {
      await db.owner.query('GRANT SELECT ON public.schema_migrations TO caferacer_app');
      expect(() => verifyPrivileges(privileges)).not.toThrow();
      const drift = await readPrivileges(db.owner, tables);
      expect(() => verifyPrivileges(drift)).toThrow();
    } finally { await db.owner.query('ROLLBACK'); }
    privileges = await readPrivileges(db.owner, tables); verifyPrivileges(privileges);
  });
  check('checks seed rows directly and rejects a persisted-field mismatch, then rolls back', async () => {
    await db.application.query('BEGIN');
    try {
      const { rows } = await db.application.query(readFileSync(new URL('../db/seeds/minimal-demo.sql', import.meta.url), 'utf8'));
      expect(await verifyMinimalDemo(db.application, tables, rows)).toMatchObject({ activeEstablishments: 1, zeroBalances: 2 });
      await db.application.query("UPDATE public.establishments SET est_description='changed' WHERE est_active");
      await expect(verifyMinimalDemo(db.application, tables)).rejects.toThrow();
    } finally { await db.application.query('ROLLBACK'); }
  });
});
