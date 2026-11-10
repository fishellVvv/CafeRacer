import { isIP } from 'node:net';

export function sessionConfiguration(env = process.env) {
  if (env.NODE_ENV && !['development', 'test', 'production'].includes(env.NODE_ENV)) {
    throw new Error('NODE_ENV must be development, test or production');
  }
  const production = env.NODE_ENV === 'production';
  const vercelProduction = env.VERCEL === '1' && env.VERCEL_ENV === 'production';
  if (vercelProduction && !production) throw new Error('Vercel Production requires NODE_ENV=production');
  const secret = env.SESSION_SECRET;
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 bytes of private random material');
  }
  let configuredOrigin = env.APP_ORIGIN;
  if (configuredOrigin === undefined && vercelProduction) {
    const domain = env.VERCEL_PROJECT_PRODUCTION_URL;
    if (typeof domain !== 'string' || domain !== domain.trim() || domain.length > 253 || isIP(domain) ||
        !/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(domain)) {
      throw new Error('A valid VERCEL_PROJECT_PRODUCTION_URL hostname is required');
    }
    configuredOrigin = `https://${domain}`;
  }
  let origin;
  try { origin = new URL(configuredOrigin ?? (production ? '' : 'http://localhost:5173')); }
  catch { throw new Error('APP_ORIGIN must be a valid trusted origin'); }
  if (origin.href !== origin.origin + '/' || origin.username || origin.password ||
      (production && origin.protocol !== 'https:') ||
      (!production && origin.protocol !== 'https:' &&
        !(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)))) {
    throw new Error('APP_ORIGIN must be a single trusted origin; HTTP is restricted to local development');
  }
  const trustProxy = env.TRUST_PROXY || false;
  if (env.VERCEL === '1' && trustProxy) throw new Error('Leave TRUST_PROXY unset on Vercel');
  // Trust explicit proxy addresses/subnets, never arbitrary forwarded headers or hop counts.
  if (trustProxy && !trustProxy.split(',').every(value => {
    const [address, mask, extra] = value.trim().split('/');
    const family = isIP(address);
    return family && extra === undefined && (mask === undefined ||
      (/^\d+$/.test(mask) && Number(mask) > 0 && Number(mask) <= (family === 4 ? 32 : 128)));
  })) throw new Error('TRUST_PROXY requires explicit IP addresses or CIDR subnets');
  return { secret, origin: origin.origin, production, secure: origin.protocol === 'https:', trustProxy,
    cookieName: production ? '__Host-caferacer.sid' : 'caferacer.sid' };
}
