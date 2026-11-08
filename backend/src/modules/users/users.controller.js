import { HttpError } from "../../http/http-error.js";
import { registerUser, DuplicateEmailError, getProfile, editProfile, ProfileAuthenticationError, changeEmail, IncorrectPasswordError } from "./users.service.js";
import { updateProfileSession } from "./users.repository.js";
import { validateRegistration, validateRegistrationQuery, validateProfile, validateEmailChange } from "./users.validation.js";
import { recordSessionActivity } from "../../security/session-lifetime.js";
import { saveSession } from "../../security/session-persistence.js";

export async function createUser(req, res) {
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  validateRegistrationQuery(req);
  const data = validateRegistration(req.body);
  let id;
  try {
    id = await registerUser(data);
  } catch (error) {
    if (error instanceof DuplicateEmailError) {
      throw new HttpError(409, "Ya existe una cuenta con ese correo electrónico.");
    }
    throw error;
  }
  // Registration never authenticates the anonymous CSRF session.
  res.status(201).json({ id });
}

export async function getOwnProfile(req, res) {
  validateRegistrationQuery(req);
  try { res.json(await getProfile(req.session.user)); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function patchOwnProfile(req, res) {
  validateRegistrationQuery(req);
  if (!req.session.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const changes = validateProfile(req.body);
  try {
    const profile = await editProfile(req.session.user, changes, async (updated, client) => {
      req.session.user.name = updated.name;
      if (!recordSessionActivity(req.session)) throw new ProfileAuthenticationError();
      // Scope the Store.set adapter to this request. Native save records the saved hash,
      // so Express emits the renewed cookie without a later, non-transactional UPSERT.
      await saveSession(req, async (sid, session) => {
        if (!await updateProfileSession(client, sid, session)) throw new ProfileAuthenticationError();
      });
    });
    res.json(profile);
  } catch (error) {
    // Suppress implicit saves/cookies after rollback or an uncertain COMMIT; never retry.
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function changeOwnEmail(req, res) {
  validateRegistrationQuery(req);
  if (!req.session.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateEmailChange(req.body);
  let profile;
  try { profile = await changeEmail(req.session.user, req.sessionID, data); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    if (error instanceof IncorrectPasswordError) throw new HttpError(403, "La contraseña actual no es correcta.");
    if (error instanceof DuplicateEmailError) throw new HttpError(409, "Ya existe una cuenta con ese correo electrónico.");
    throw error;
  }
  // The transaction already deleted every authenticated SID. Do not save/destroy again.
  req.session = null;
  const cookie = res.locals.sessionCookie;
  res.clearCookie(cookie.name, cookie.options);
  res.json(profile);
}
