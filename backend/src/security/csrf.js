import { randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { HttpError } from '../http/http-error.js';

export const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const querySchema = z.strictObject({});
export const createCsrfToken = () => randomBytes(32).toString('base64url');
export const csrfFailure = () => new HttpError(403, 'No se ha podido verificar la seguridad de la solicitud.');

export function verifyOrigin(req, origin) {
  const supplied = req.get('Origin');
  if (supplied !== undefined) {
    if (supplied !== origin) throw csrfFailure();
  } else if (!safeMethods.has(req.method)) {
    try {
      if (new URL(req.get('Referer')).origin !== origin) throw csrfFailure();
    } catch { throw csrfFailure(); }
  }
  if (req.get('Sec-Fetch-Site') === 'cross-site') throw csrfFailure();
}

export function verifyCsrf(req) {
  if (safeMethods.has(req.method)) return;
  const actual = req.get('X-CSRF-Token');
  const expected = req.session.csrfToken;
  if (typeof actual !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(actual) ||
      typeof expected !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(expected) ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) throw csrfFailure();
}

export function issueCsrf(req, res, next) {
  const query = new URLSearchParams(req.originalUrl.split('?')[1] ?? '');
  const names = [...query.keys()];
  if (!querySchema.safeParse(Object.fromEntries(query)).success) throw new HttpError(400, 'Esta consulta no admite parámetros.', {
    errors: [...new Set(names)].map(field => ({ source: 'query', field, code: 'unknown_field',
      detail: 'Parámetro de consulta no admitido.' })),
  });
  if (!req.session.csrfToken) {
    req.session.csrfToken = createCsrfToken();
    req.session.createdAt = Date.now();
    // Report success only after PostgreSQL has acknowledged persistence.
    return req.session.save(error => error ? next(error) : res.json({ csrfToken: req.session.csrfToken }));
  }
  res.json({ csrfToken: req.session.csrfToken });
}
