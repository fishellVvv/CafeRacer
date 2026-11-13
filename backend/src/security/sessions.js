import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { logger } from '../logging/logger.js';
import { sessionConfiguration } from './session-config.js';
import { enforceSessionLifetime, IDLE_LIMIT } from './session-lifetime.js';
import { safeMethods, verifyOrigin, verifyCsrf, csrfFailure } from './csrf.js';

const PgStore = connectPgSimple(session);

export function createSessionStore(pool) {
  if (!pool || typeof pool.query !== 'function') throw new Error('An explicit PostgreSQL pool is required');
  return new PgStore({ pool, schemaName: 'public', tableName: 'http_sessions',
    createTableIfMissing: false, disableTouch: true, pruneSessionInterval: 900,
    errorLog: (_message, error) => logger.error({ event: 'session.store.failed', err: error }) });
}

export function sessionBoundary({ config, pool, store } = {}) {
  let middleware;
  return (req, res, next) => {
    const sessionEndpoint = /^\/api\/v1\/(?:auth\/(?:csrf|session)|users\/me|credits\/me(?:\/movements)?|memberships\/me(?:\/quote)?)\/?(?:\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/establishments\/[^/?]+\/credits(?:\/(?:movements|recipients))?\/?(?:\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/establishments\/[^/?]+\/parking-(?:availability|blocks)(?:\/|\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/establishments\/[^/?]+\/(?:routes|events|organized-rides|reservations)(?:\/|\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/establishments\/[^/?]+\/(?:operational-info|dashboard)\/?(?:\?|$)/i.test(req.originalUrl) ||
      (/^\/api\/v1\/(?:establishments|routes)\/[^/?]+\/images\/?(?:\?|$)/i.test(req.originalUrl) &&
        /(?:^|;\s*)(?:caferacer\.sid|__Host-caferacer\.sid)=/u.test(req.headers.cookie ?? '')) ||
      (/^\/api\/v1\/images\/[^/?]+\/content\/?(?:\?|$)/i.test(req.originalUrl) &&
        /(?:^|;\s*)(?:caferacer\.sid|__Host-caferacer\.sid)=/u.test(req.headers.cookie ?? '')) ||
      /^\/api\/v1\/(?:events|organized-rides)\/[^/?]+\/images\/?(?:\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/(?:routes\/[^/?]+\/gpx|organized-rides\/[^/?]+\/route\/gpx)\/?(?:\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/me\/reservations(?:\/|\?|$)/i.test(req.originalUrl) ||
      /^\/api\/v1\/admin(?:\/|\?|$)/i.test(req.originalUrl);
    // Existing anonymous public reads need neither a session nor a database round trip.
    if (safeMethods.has(req.method) && !sessionEndpoint) return next();
    res.set('Cache-Control', 'no-store');
    try {
      const settings = config ?? sessionConfiguration();
      if (settings.secure && !req.secure) throw csrfFailure();
      verifyOrigin(req, settings.origin);
      const cookieOptions = { httpOnly: true, secure: settings.secure, sameSite: 'lax', path: '/' };
      // Reuse the configured name/attributes for removal; never copy maxAge or expires.
      res.locals.sessionCookie = { name: settings.cookieName, options: cookieOptions };
      middleware ??= session({ name: settings.cookieName, secret: settings.secret,
        store: store ?? createSessionStore(pool), resave: false, saveUninitialized: false, rolling: false,
        cookie: { ...cookieOptions, maxAge: IDLE_LIMIT } });
      middleware(req, res, error => {
        if (error) return next(error);
        enforceSessionLifetime(req, res, error => {
          if (error) return next(error);
          try { verifyCsrf(req); next(); } catch (failure) { next(failure); }
        });
      });
    } catch (error) { next(error); }
  };
}
