import { HttpError } from "../../http/http-error.js";
import { createCsrfToken } from "../../security/csrf.js";
import { startAuthenticatedLifetime } from "../../security/session-lifetime.js";
import { authenticate, currentSessionUser, InvalidCredentialsError } from "./auth.service.js";
import { validateLogin, validateAuthQuery } from "./auth.validation.js";

const regenerate = req => new Promise((resolve, reject) =>
  req.session.regenerate(error => error ? reject(error) : resolve()));

export async function login(req, res) {
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  validateAuthQuery(req);
  const data = validateLogin(req.body);
  let user;
  try {
    user = await authenticate(data);
  } catch (error) {
    if (error instanceof InvalidCredentialsError) {
      throw new HttpError(401, "No se ha podido iniciar sesión con los datos facilitados.");
    }
    throw error;
  }
  // Destroy the previous ID before assigning identity or a fresh CSRF token.
  await regenerate(req);
  startAuthenticatedLifetime(req.session);
  req.session.user = user;
  req.session.csrfToken = createCsrfToken();
  try {
    await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
  } catch (error) {
    // Do not retry a failed/uncertain save implicitly while sending the error response.
    req.session = null;
    throw error;
  }
  res.json({ user });
}

export async function getSession(req, res) {
  validateAuthQuery(req);
  if (!req.session.user) return res.json({ authenticated: false, user: null });
  const user = await currentSessionUser(req.session.user);
  if (!user) {
    await regenerate(req);
    return res.json({ authenticated: false, user: null });
  }
  // A passive read never calls recordSessionActivity or changes the stored context.
  res.json({ authenticated: true, user });
}

export async function logout(req, res) {
  validateAuthQuery(req);
  // Origin, lifetime and CSRF have already been checked by the session boundary.
  if (!req.session.user || !await currentSessionUser(req.session.user)) {
    throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  }
  await new Promise((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
  // Do not report success or clear the browser cookie before storage acknowledges deletion.
  const cookie = res.locals.sessionCookie;
  res.clearCookie(cookie.name, cookie.options);
  res.status(204).end();
}
