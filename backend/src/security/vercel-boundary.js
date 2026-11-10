import { isIP } from 'node:net';
import { HttpError } from '../http/http-error.js';

// Used only by src/vercel.js, never inferred from client headers or enabled by the local server.
export function vercelBoundary(environment) {
  return (req, res, next) => {
    // Vercel's public CDN enforces HTTPS before invoking Functions, and overwrites X-Forwarded-For.
    // No trust proxy, forwarded protocol/host, hop count or assumed proxy IP range is needed.
    const ip = req.get('X-Forwarded-For');
    if (environment !== 'production' || typeof ip !== 'string' || !isIP(ip)) {
      res.set('Cache-Control', 'no-store');
      return next(new HttpError(503, 'El servicio no está disponible temporalmente.'));
    }
    Object.defineProperties(req, { protocol: { value: 'https' }, ip: { value: ip } });
    next();
  };
}
