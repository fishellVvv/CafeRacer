import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import process from 'node:process';
import pg from 'pg';
import request from 'supertest';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createSessionStore } from '../src/security/sessions.js';
import { sessionConfiguration } from '../src/security/session-config.js';
import { issueCsrf } from '../src/security/csrf.js';
import { logger } from '../src/logging/logger.js';
import { PostgresSandbox } from './support/postgres-sandbox.js';
import { sessionProbe } from './support/session-probe.js';
import { integrationEvidence } from './support/integration-evidence.js';
import { resultFile } from '../db/evidence.js';
import { readCatalog, verifyCatalog } from '../db/verification.js';
import { verifySessionPrivileges } from '../db/session-verification.js';

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== '1')('sessions and CSRF with isolated PostgreSQL', () => {
  let db, evidence;
  const owned = new Set(), pools = [], stores = [];
  const origin = 'http://localhost:5173';
  const config = sessionConfiguration({ SESSION_SECRET: randomBytes(48).toString('base64url'), APP_ORIGIN: origin });
  function setup() {
    const pool = new pg.Pool(db.config.app); pools.push(pool);
    const store = createSessionStore(pool); stores.push(store);
    const set = store.set.bind(store);
    store.set = (sid, data, callback) => { owned.add(sid); set(sid, data, callback); };
    return { ...sessionProbe(config, store), store, pool };
  }
  async function issued(app) {
    const response = await request(app).get('/api/v1/auth/csrf').expect(200);
    return { token: response.body.csrfToken, cookie: response.headers['set-cookie'][0].split(';')[0] };
  }
  const check = (name, operation) => it(name, () => evidence.check(name, operation));
  beforeAll(async () => {
    evidence = integrationEvidence(resultFile('sessions-postgres'), [
      ['test', new URL(import.meta.url)],
      ['sessions', new URL('../src/security/sessions.js', import.meta.url)],
      ['csrf', new URL('../src/security/csrf.js', import.meta.url)],
      ['lifetime', new URL('../src/security/session-lifetime.js', import.meta.url)],
      ['configuration', new URL('../src/security/session-config.js', import.meta.url)],
      ['app', new URL('../src/app.js', import.meta.url)],
      ['logger', new URL('../src/logging/logger.js', import.meta.url)],
      ['policy', new URL('../db/security/session-privileges.sql', import.meta.url)],
      ['verification', new URL('../db/session-verification.js', import.meta.url)],
      ['migration', new URL('../db/migrations/20261108101921_http_sessions.sql', import.meta.url)],
    ]);
    await evidence.check('isolated local identity, unchanged functional schema and session infrastructure', async () => {
      db = new PostgresSandbox(); await db.open();
      expect((await db.owner.query('SELECT count(*)::int AS n FROM public.http_sessions')).rows[0].n).toBe(0);
      await verifySessionPrivileges(db.owner);
    });
  });
  afterAll(async () => {
    try {
      await Promise.all(stores.map(store => store.close()));
      await Promise.all(pools.map(pool => pool.end()));
      if (db?.before) {
        await db.owner.query('ROLLBACK');
        await db.owner.query('DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])', [[...owned]]);
        expect((await db.owner.query('SELECT count(*)::int AS n FROM public.http_sessions')).rows[0].n).toBe(0);
        evidence.run.database = await db.verifyRestored();
        evidence.run.technicalRowsRemaining = 0;
      }
    } finally { if (db) await db.close(); evidence?.save(); }
  });

  check('persists and recovers an anonymous session through independent pools and app instances', async () => {
    const first = setup();
    const app = createApp({ sessionConfig: config, sessionPool: first.pool, sessionStore: first.store });
    const credentials = await issued(app);
    const second = setup();
    const response = await request(second.app).get('/api/v1/auth/csrf').set('Cookie', credentials.cookie)
      .expect(200).expect('Cache-Control', 'no-store');
    expect(response.body).toEqual({ csrfToken: credentials.token });
    expect(response.headers['set-cookie']).toBeUndefined();
    const { rows } = await db.owner.query('SELECT sess FROM public.http_sessions WHERE sid=ANY($1::varchar[])', [[...owned]]);
    expect(rows.some(row => row.sess.csrfToken === credentials.token && row.sess.authenticatedAt === undefined)).toBe(true);
  });
  for (const method of ['post', 'put', 'patch', 'delete']) {
    check(`real stored session: ${method} accepts only the matching token before the mutation sink`, async () => {
      const { app, effects } = setup();
      const own = await issued(app), other = await issued(app);
      for (const token of [undefined, 'bad', 'x'.repeat(43), other.token]) {
        const call = request(app)[method]('/probe').set('Cookie', own.cookie).set('Origin', origin);
        if (token) call.set('X-CSRF-Token', token);
        const response = await call.expect(403).expect('Content-Type', /application\/problem\+json/);
        expect(response.body.status).toBe(403); expect(effects()).toBe(0);
      }
      await request(app)[method]('/probe').set('Origin', origin).set('X-CSRF-Token', own.token).expect(403);
      await request(app)[method]('/probe').set('Cookie', own.cookie).set('Origin', origin)
        .set('X-CSRF-Token', own.token).expect(204);
      expect(effects()).toBe(1);
    });
  }
  check('rejects unauthorized origins and missing provenance without functional effects', async () => {
    const { app, effects } = setup(); const credentials = await issued(app);
    for (const badOrigin of [undefined, 'null', 'https://attacker.test']) {
      const call = request(app).post('/probe').set('Cookie', credentials.cookie).set('X-CSRF-Token', credentials.token);
      if (badOrigin) call.set('Origin', badOrigin);
      await call.expect(403);
    }
    expect(effects()).toBe(0); await db.verifyRestored();
  });
  check('passive token retrieval does not renew the stored inactivity deadline', async () => {
    const { app } = setup(); const credentials = await issued(app);
    const before = (await db.owner.query('SELECT sid,expire FROM public.http_sessions ORDER BY sid')).rows;
    await request(app).get('/api/v1/auth/csrf').set('Cookie', credentials.cookie).expect(200);
    expect((await db.owner.query('SELECT sid,expire FROM public.http_sessions ORDER BY sid')).rows).toEqual(before);
  });
  check('a tampered cookie cannot recover the stored session or authorize a mutation', async () => {
    const { app, effects } = setup(); const credentials = await issued(app);
    await request(app).post('/probe').set('Cookie', credentials.cookie + 'invalid')
      .set('Origin', origin).set('X-CSRF-Token', credentials.token).expect(403);
    const fresh = await request(app).get('/api/v1/auth/csrf').set('Cookie', credentials.cookie + 'invalid').expect(200);
    expect(fresh.body.csrfToken).not.toBe(credentials.token); expect(effects()).toBe(0);
  });
  check('persists a production session with Secure, HttpOnly, SameSite and __Host cookie constraints', async () => {
    const { store } = setup();
    const production = sessionConfiguration({ SESSION_SECRET: config.secret, NODE_ENV: 'production',
      APP_ORIGIN: 'https://caferacer.test', TRUST_PROXY: '127.0.0.1,::1' });
    const { app } = sessionProbe(production, store);
    const response = await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-Proto', 'https').expect(200);
    expect(response.headers['set-cookie'][0]).toMatch(/^__Host-caferacer\.sid=/);
    for (const attribute of ['; Secure', '; HttpOnly', '; SameSite=Lax', '; Path=/']) {
      expect(response.headers['set-cookie'][0]).toContain(attribute);
    }
    expect(response.headers['set-cookie'][0]).not.toContain('Domain=');
    expect(Object.keys(response.body)).toEqual(['csrfToken']);
  });
  check('server checks both idle and absolute deadlines independently of an unexpired store row', async () => {
    const { app } = setup();
    for (const absolute of [false, true]) {
      const credentials = await issued(app);
      const { rows: [row] } = await db.owner.query('SELECT sid,sess FROM public.http_sessions WHERE sess->>\'csrfToken\'=$1', [credentials.token]);
      const day = 86_400_000, now = Date.now();
      row.sess.createdAt = now - 32 * day;
      if (absolute) { row.sess.authenticatedAt = now - 31 * day; row.sess.lastActivityAt = now - day; }
      else { row.sess.authenticatedAt = now - 20 * day; row.sess.lastActivityAt = now - 15 * day; }
      await db.owner.query('UPDATE public.http_sessions SET sess=$1::json,expire=now()+interval \'1 day\' WHERE sid=$2', [row.sess, row.sid]);
      const fresh = await request(app).get('/api/v1/auth/csrf').set('Cookie', credentials.cookie).expect(200);
      expect(fresh.body.csrfToken).not.toBe(credentials.token);
      expect((await db.owner.query('SELECT count(*)::int AS n FROM public.http_sessions WHERE sid=$1', [row.sid])).rows[0].n).toBe(0);
      await request(app).post('/probe').set('Cookie', fresh.headers['set-cookie'][0].split(';')[0])
        .set('Origin', origin).set('X-CSRF-Token', credentials.token).expect(403);
    }
  });
  check('regeneration invalidates the old ID and token (test sink, no login implementation)', async () => {
    const { app } = setup();
    app.post('/rotate', (req, res, next) => req.session.regenerate(error => error ? next(error) : issueCsrf(req, res, next)));
    const old = await issued(app);
    const fresh = await request(app).post('/rotate').set('Cookie', old.cookie).set('Origin', origin).set('X-CSRF-Token', old.token).expect(200);
    expect(fresh.body.csrfToken).not.toBe(old.token);
    await request(app).post('/probe').set('Cookie', old.cookie).set('Origin', origin).set('X-CSRF-Token', old.token).expect(403);
  });
  check('denies identity updates, DDL, TRUNCATE and migration metadata as application', async () => {
    for (const sql of [
      "UPDATE public.http_sessions SET sid='forbidden' WHERE false",
      'ALTER TABLE public.http_sessions ADD forbidden text',
      'TRUNCATE public.http_sessions', 'SELECT * FROM public.schema_migrations',
    ]) await expect(db.application.query(sql)).rejects.toMatchObject({ code: '42501' });
  });
  check('repairs controlled session ACL drift and applies the technical policy idempotently in rollback', async () => {
    const sql = readFileSync(new URL('../db/security/session-privileges.sql', import.meta.url), 'utf8');
    await db.owner.query('BEGIN');
    try {
      await db.owner.query('GRANT UPDATE(sid) ON public.http_sessions TO caferacer_app');
      await expect(verifySessionPrivileges(db.owner)).rejects.toThrow();
      await db.owner.query(`SELECT set_config('caferacer.expected_database','caferacer_test',true),
        set_config('caferacer.migrator_role','caferacer_migrator',true),set_config('caferacer.app_role','caferacer_app',true)`);
      await db.owner.query(sql); const first = await verifySessionPrivileges(db.owner);
      await db.owner.query(sql); expect(await verifySessionPrivileges(db.owner)).toEqual(first);
    } finally { await db.owner.query('ROLLBACK'); }
  });
  check('rejects technical schema drift using explicit DDL expectations and rolls it back', async () => {
    await db.owner.query('BEGIN');
    try {
      await db.owner.query('DROP INDEX public.http_sessions_expire_idx');
      const tables = Object.keys(db.before.data);
      const actual = await readCatalog(db.owner, tables);
      expect(() => verifyCatalog(actual)).toThrow();
    } finally { await db.owner.query('ROLLBACK'); }
  });
  check('prunes an expired technical fixture without affecting functional rows', async () => {
    const { app, store } = setup(); const credentials = await issued(app);
    await db.owner.query('UPDATE public.http_sessions SET expire=now()-interval \'1 day\' WHERE sess->>\'csrfToken\'=$1', [credentials.token]);
    await new Promise((resolve, reject) => store.pruneSessions(error => error ? reject(error) : resolve()));
    expect((await db.owner.query('SELECT count(*)::int AS n FROM public.http_sessions WHERE sess->>\'csrfToken\'=$1', [credentials.token])).rows[0].n).toBe(0);
  });
  check('serializes store failures safely (controlled fault, not a real PostgreSQL outage)', async () => {
    const { app, store } = setup(); const credentials = await issued(app);
    const logs = [], marker = 'private-session-marker';
    const stream = vi.spyOn(logger[pino.symbols.streamSym], 'write').mockImplementation(line => logs.push(JSON.parse(line)));
    const get = vi.spyOn(store, 'get').mockImplementationOnce((_sid, callback) => callback(Object.assign(new Error(marker), { code: '57P03' })));
    try {
      const response = await request(app).get('/api/v1/auth/csrf').set('Cookie', credentials.cookie).expect(503);
      const serialized = JSON.stringify({ body: response.body, logs });
      for (const secret of [marker, credentials.token, credentials.cookie, config.secret]) assert(!serialized.includes(secret));
      expect(response.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/);
    } finally { get.mockRestore(); stream.mockRestore(); }
  });
});
