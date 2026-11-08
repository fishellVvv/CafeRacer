import { HttpError } from "../../http/http-error.js";
import { createCsrfToken } from "../../security/csrf.js";
import { startAuthenticatedLifetime } from "../../security/session-lifetime.js";
import { authenticate, currentSessionUser, InvalidCredentialsError } from "./auth.service.js";
import { validateLogin, validateAuthQuery } from "./auth.validation.js";
import { insertAuthenticatedSession, deleteSession } from "./auth.repository.js";
import { saveSession, regenerateSession } from "../../security/session-persistence.js";

const regenerate = req => new Promise((resolve, reject) =>
  req.session.regenerate(error => error ? reject(error) : resolve()));

export async function login(req, res) {
  let user;
  try {
    user = await req.runAccountRequest(async transactionClient => {
      if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
      validateAuthQuery(req);
      const data = validateLogin(req.body);
      try {
        return await authenticate(data, async (current, client) => {
          await regenerateSession(req, sid => deleteSession(client, sid));
          startAuthenticatedLifetime(req.session);
          req.session.user = current;
          req.session.csrfToken = createCsrfToken();
          await saveSession(req, (sid, session) => insertAuthenticatedSession(client, sid, session));
        }, transactionClient);
      } catch (error) {
        if (error instanceof InvalidCredentialsError) throw new HttpError(401, "No se ha podido iniciar sesión con los datos facilitados.");
        throw error;
      }
    });
  } catch (error) {
    // Never implicitly persist after rollback or an uncertain COMMIT.
    req.session = null;
    throw error;
  }
  // A regenerated SID otherwise triggers another save at res.end. This terminal
  // response is already committed; never UPSERT a SID invalidated in the meantime.
  req.session.save = done => { done?.(); return req.session; };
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
