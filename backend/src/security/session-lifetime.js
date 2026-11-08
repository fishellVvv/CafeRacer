export const IDLE_LIMIT = 14 * 24 * 60 * 60 * 1000;
export const ABSOLUTE_LIMIT = 30 * 24 * 60 * 60 * 1000;

export function sessionDeadline(session) {
  const { createdAt, authenticatedAt, lastActivityAt } = session;
  if (!Number.isSafeInteger(createdAt) || createdAt < 0) return 0;
  if (authenticatedAt === undefined) return createdAt + IDLE_LIMIT;
  if (!Number.isSafeInteger(authenticatedAt) || !Number.isSafeInteger(lastActivityAt) ||
      authenticatedAt < createdAt || lastActivityAt < authenticatedAt) return 0;
  return Math.min(lastActivityAt + IDLE_LIMIT, authenticatedAt + ABSOLUTE_LIMIT);
}

// Call only after successful authentication and session regeneration.
export function startAuthenticatedLifetime(session, now = Date.now()) {
  session.createdAt ??= now;
  session.authenticatedAt = now;
  session.lastActivityAt = now;
}

// Explicit route-level activity; never called by global middleware or automatic reads.
export function recordSessionActivity(session, now = Date.now()) {
  if (session.authenticatedAt === undefined || now >= sessionDeadline(session)) return false;
  session.lastActivityAt = now;
  session.cookie.maxAge = sessionDeadline(session) - now;
  return true;
}

export function enforceSessionLifetime(req, _res, next) {
  const now = Date.now();
  if (req.session.createdAt === undefined && req.session.csrfToken === undefined &&
      req.session.user === undefined && req.session.authenticatedAt === undefined) return next();
  const deadline = req.session.user && req.session.authenticatedAt === undefined ? 0 : sessionDeadline(req.session);
  if (now >= deadline) return req.session.regenerate(next);
  req.session.cookie.maxAge = deadline - now;
  next();
}
