import request from 'supertest';
import session from 'express-session';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as application from '../src/app.js';
import { sessionConfiguration } from '../src/security/session-config.js';
import { IDLE_LIMIT, ABSOLUTE_LIMIT, sessionDeadline, startAuthenticatedLifetime, recordSessionActivity } from '../src/security/session-lifetime.js';
import { createTestApp as createApp } from './support/test-app.js';
import { createSessionStore } from '../src/security/sessions.js';
import { sessionProbe } from './support/session-probe.js';
import { memoryRequestLimits } from './support/request-limits.js';

const secret = 'controlled-test-secret-'.repeat(3);
const origin = 'http://localhost:5173';
const config = sessionConfiguration({ SESSION_SECRET: secret, APP_ORIGIN: origin });
// Explicit controlled double only; PostgreSQL behavior is tested separately.
let store;
afterEach(() => store?.clear());
function setup(settings = config) {
  store = new session.MemoryStore();
  const probe = sessionProbe(settings, store);
  return { ...probe, agent: request.agent(probe.app) };
}

describe('session configuration and lifetime primitives', () => {
  it('requires private entropy and explicit HTTPS production origin', () => {
    expect(() => sessionConfiguration({})).toThrow();
    expect(() => createSessionStore()).toThrow();
    expect(() => sessionConfiguration({ SESSION_SECRET: 'short' })).toThrow();
    expect(() => sessionConfiguration({ SESSION_SECRET: secret, NODE_ENV: 'Production' })).toThrow();
    for (const APP_ORIGIN of ['http://example.com', 'https://example.com/path', 'https://user:pass@example.com']) {
      expect(() => sessionConfiguration({ SESSION_SECRET: secret, APP_ORIGIN, NODE_ENV: 'production' })).toThrow();
    }
    expect(() => sessionConfiguration({ SESSION_SECRET: secret, TRUST_PROXY: 'true' })).toThrow();
    expect(() => sessionConfiguration({ SESSION_SECRET: secret, TRUST_PROXY: '1' })).toThrow();
  });
  it('uses the system production domain only on Vercel Production and preserves explicit origins', () => {
    const env = { SESSION_SECRET: secret, NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'project.example.test' };
    const settings = sessionConfiguration(env);
    expect(settings).toMatchObject({ origin: 'https://project.example.test', secure: true, trustProxy: false });
    expect(sessionConfiguration({ ...env, APP_ORIGIN: 'https://explicit.test' }).origin).toBe('https://explicit.test');
    expect(sessionConfiguration({ SESSION_SECRET: secret, APP_ORIGIN: origin }).origin).toBe(origin);
    for (const changed of [{ VERCEL_ENV: 'preview' }, { VERCEL_ENV: 'development' }, { VERCEL: undefined },
      { NODE_ENV: 'development' }, { APP_ORIGIN: '' }, { APP_ORIGIN: 'http://example.test' }, { TRUST_PROXY: '127.0.0.1' }]) {
      expect(() => sessionConfiguration({ ...env, ...changed })).toThrow();
    }
  });
  it('rejects invalid automatic domains instead of deriving an origin from request headers or URL fragments', () => {
    for (const domain of [undefined, '', 'https://example.test', 'example.test/path', 'example.test/', 'example.test:443',
      'user@example.test', 'example.test?query=1', 'example.test#fragment', 'example.test\n', '127.0.0.1']) {
      expect(() => sessionConfiguration({ SESSION_SECRET: secret, NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production',
        VERCEL_PROJECT_PRODUCTION_URL: domain })).toThrow();
    }
  });
  it('caps renewal by the absolute limit and never treats passive reads as activity', () => {
    const created = 1_000_000;
    const data = { createdAt: created, cookie: {} };
    startAuthenticatedLifetime(data, created);
    expect(sessionDeadline(data)).toBe(created + IDLE_LIMIT);
    expect(recordSessionActivity(data, created + IDLE_LIMIT - 1)).toBe(true);
    expect(recordSessionActivity(data, created + 2 * IDLE_LIMIT - 2)).toBe(true);
    expect(sessionDeadline(data)).toBe(created + ABSOLUTE_LIMIT);
    expect(recordSessionActivity(data, created + ABSOLUTE_LIMIT)).toBe(false);
    expect(sessionDeadline({ createdAt: created, authenticatedAt: created })).toBe(0);
  });
});

describe('HTTP CSRF with a controlled store (no PostgreSQL)', () => {
  it('issues only a CSRF token and a persistent local HttpOnly cookie, without authenticating', async () => {
    const { agent } = setup();
    const first = await agent.get('/api/v1/auth/csrf').expect(200).expect('Cache-Control', 'no-store');
    expect(Object.keys(first.body)).toEqual(['csrfToken']);
    expect(first.body.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const cookie = first.headers['set-cookie'][0];
    expect(cookie).toMatch(/^caferacer\.sid=/); expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax'); expect(cookie).toContain('Path=/'); expect(cookie).toContain('Expires=');
    expect(cookie).not.toMatch(/Domain=|; Secure/);
    const again = await agent.get('/api/v1/auth/csrf').expect(200);
    expect(again.body).toEqual(first.body); expect(again.headers['set-cookie']).toBeUndefined();
  });
  for (const method of ['post', 'put', 'patch', 'delete']) {
    it(`${method} rejects absent, malformed and foreign tokens before effects`, async () => {
      const { agent, effects, app } = setup();
      const token = (await agent.get('/api/v1/auth/csrf')).body.csrfToken;
      const foreign = (await request(app).get('/api/v1/auth/csrf')).body.csrfToken;
      for (const candidate of [undefined, 'wrong', 'x'.repeat(43), foreign]) {
        const call = agent[method]('/probe').set('Origin', origin);
        if (candidate) call.set('X-CSRF-Token', candidate);
        const response = await call.expect(403).expect('Content-Type', /application\/problem\+json/);
        expect(response.body).toMatchObject({ status: 403, type: 'about:blank' });
        expect(JSON.stringify(response.body)).not.toContain(token); expect(effects()).toBe(0);
      }
      await agent[method]('/probe').set('Origin', origin).set('X-CSRF-Token', token).expect(204);
      expect(effects()).toBe(1);
    });
  }
  it('rejects missing or malicious origin information even with a valid token', async () => {
    const { agent, effects } = setup(); const token = (await agent.get('/api/v1/auth/csrf')).body.csrfToken;
    for (const candidate of [undefined, 'null', 'http://attacker.test', origin + '.attacker.test', origin + '/path']) {
      const call = agent.post('/probe').set('X-CSRF-Token', token);
      if (candidate) call.set('Origin', candidate);
      await call.expect(403);
    }
    await agent.post('/probe').set('Referer', origin + '/establecimientos').set('X-CSRF-Token', token).expect(204);
    await agent.post('/probe').set('Origin', origin).set('Sec-Fetch-Site', 'cross-site').set('X-CSRF-Token', token).expect(403);
    expect(effects()).toBe(1);
  });
  it('does not set a session for foreign CSRF reads or public health requests', async () => {
    const { app } = setup();
    const response = await request(app).get('/api/v1/auth/csrf').set('Origin', 'https://attacker.test').expect(403);
    expect(response.headers['set-cookie']).toBeUndefined();
    const publicApp = createApp({ sessionConfig: config, sessionStore: store });
    const health = await request(publicApp).get('/api/v1/health').expect(200);
    expect(health.body).toEqual({ status: 'ok' }); expect(health.headers['set-cookie']).toBeUndefined();
    await request(publicApp).get('/api/v1/auth/csrf?token=untrusted').expect(400);
    await request(publicApp).get('/API/v1/AUTH/CSRF').expect(200);
  });
  it('checks CSRF before parsing a body and preserves the 400 for malformed authorized JSON', async () => {
    const { agent, effects } = setup();
    const token = (await agent.get('/api/v1/auth/csrf')).body.csrfToken;
    await agent.post('/probe').set('Origin', origin).set('Content-Type', 'application/json').send('{').expect(403);
    await agent.post('/probe').set('Origin', origin).set('X-CSRF-Token', token)
      .set('Content-Type', 'application/json').send('{').expect(400);
    expect(effects()).toBe(0);
  });
  it('requires a secure transport and trusts only explicitly configured proxies in production', async () => {
    const production = sessionConfiguration({ SESSION_SECRET: secret, NODE_ENV: 'production', APP_ORIGIN: 'https://caferacer.test' });
    const { app } = setup(production);
    await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-Proto', 'https').set('X-Vercel-Env', 'production').expect(403);
    const trusted = setup({ ...production, trustProxy: '127.0.0.1,::1' });
    const response = await request(trusted.app).get('/api/v1/auth/csrf').set('X-Forwarded-Proto', 'https').expect(200);
    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toMatch(/^__Host-caferacer\.sid=/); expect(cookie).toContain('; Secure');
    expect(cookie).toContain('; HttpOnly'); expect(cookie).toContain('; SameSite=Lax');
    expect(cookie).toContain('; Path=/'); expect(cookie).not.toContain('Domain=');
  });

  it('initializes Vercel Production without trust proxy and preserves secure sessions, origin, CSRF and rate-limit IPs', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', secret);
    vi.stubEnv('APP_ORIGIN', undefined);
    vi.stubEnv('TRUST_PROXY', '');
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'caferacer.test');
    store = new session.MemoryStore();
    const createApp = application.createApp;
    const limiter = memoryRequestLimits(), limited = vi.spyOn(limiter, 'run');
    // Keep the real entrypoint, configuration and HTTP middleware; only persistence is in memory.
    const factory = vi.spyOn(application, 'createApp').mockImplementationOnce(options => createApp({ ...options, sessionStore: store, requestLimiter: limiter }));
    try {
      const { default: app } = await import('../src/vercel.js');
      expect(factory).toHaveBeenCalledWith({ sessionConfig: sessionConfiguration(), vercelEnvironment: 'production' });
      expect(app.get('trust proxy')).toBe(false);
      const unavailable = await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-Proto', 'https').expect(503);
      expect(unavailable.headers['set-cookie']).toBeUndefined();
      // HTTPS follows the platform's public ingress guarantee, not a client-controlled protocol header.
      const initial = await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-For', '203.0.113.8').set('X-Forwarded-Proto', 'http').expect(200);
      const cookie = initial.headers['set-cookie'][0];
      expect(cookie).toMatch(/^__Host-caferacer\.sid=/);
      for (const attribute of ['; Secure', '; HttpOnly', '; SameSite=Lax', '; Path=/']) expect(cookie).toContain(attribute);
      expect(cookie).not.toContain('Domain=');
      const continued = await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-For', '203.0.113.8')
        .set('Cookie', cookie.split(';')[0]).expect(200);
      expect(continued.body.csrfToken).toBe(initial.body.csrfToken);
      await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-For', '203.0.113.8')
        .set('Host', 'attacker.test').set('X-Forwarded-Host', 'attacker.test').set('Origin', 'https://attacker.test').expect(403);
      await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', '203.0.113.8').set('Origin', 'https://caferacer.test')
        .set('Cookie', cookie.split(';')[0]).send({ email: 'fixture@example.test', password: 'fictitious' }).expect(403);
      expect(limited).toHaveBeenCalledWith('login', '203.0.113.8', undefined, expect.any(Function));
      for (const ip of ['invalid', '203.0.113.8, 198.51.100.9']) {
        await request(app).get('/api/v1/auth/csrf').set('X-Forwarded-For', ip).expect(503);
      }
    } finally { factory.mockRestore(); vi.unstubAllEnvs(); }
  });
  it('blocks Preview before sessions, cron or persistence even if credentials were accidentally available', async () => {
    store = new session.MemoryStore();
    const get = vi.spyOn(store, 'get'), query = vi.fn(), limiter = memoryRequestLimits(), limited = vi.spyOn(limiter, 'run');
    const preview = createApp({ sessionConfig: config, sessionStore: store, sessionPool: { query }, requestLimiter: limiter, vercelEnvironment: 'preview' });
    for (const path of ['/api/v1/auth/csrf', '/api/v1/credits/me', '/api/internal/cron/membership-credits']) {
      const response = await request(preview).get(path).set('X-Forwarded-For', '203.0.113.8').set('Cookie', 'caferacer.sid=fictitious')
        .set('Authorization', 'Bearer fictitious').expect(503).expect('Cache-Control', 'no-store');
      expect(response.headers['set-cookie']).toBeUndefined();
    }
    await request(preview).post('/api/v1/auth/login').set('X-Forwarded-For', '203.0.113.8').send({}).expect(503);
    expect(get).not.toHaveBeenCalled(); expect(query).not.toHaveBeenCalled(); expect(limited).not.toHaveBeenCalled();
  });
});
