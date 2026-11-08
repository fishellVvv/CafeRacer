import process from 'node:process';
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
    expect(verifyCatalog(catalog)).toMatchObject({ tables: 23, columns: 206, foreignKeys: 51, exclusions: 2 });
  });
  it('checks protected identities, ownership, histories and infrastructure access', async () => {
    verifyPrivileges(await readPrivileges(db.owner));
    const report = await validateApplicationOperations({ app: db.application });
    expect(report.summary.failed).toBe(0);
  });
});
