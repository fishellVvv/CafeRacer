import { HttpError } from "../../http/http-error.js";
import { registerUser, DuplicateEmailError, getProfile, editProfile, ProfileAuthenticationError, changeEmail, changePassword, IncorrectPasswordError, listUsers, getUser } from "./users.service.js";
import { updateProfileSession } from "./users.repository.js";
import { validateRegistration, validateRegistrationQuery, validateProfile, validateEmailChange, validatePasswordChange, validateAdminUsersQuery } from "./users.validation.js";
import { validateId } from "../../http/validation.js";
import { recordSessionActivity } from "../../security/session-lifetime.js";
import { saveSession } from "../../security/session-persistence.js";
import { changeAdministration, AdministrationConflictError, UserNotFoundError, InvalidEstablishmentError, activateAccount, AccountAlreadyActiveError, deactivateAccount, AccountAlreadyInactiveError } from "./users.service.js";
import { validateAdministration, validateActivation, validateDeactivation } from "./users.validation.js";

export async function activateAdminUser(req, res) {
  validateRegistrationQuery(req);
  const id = validateId(req.params.id);
  validateActivation(req.body);
  try { res.json(await activateAccount(req.session.user, req.sessionID, id)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    if (error instanceof UserNotFoundError) throw new HttpError(404, "No se ha encontrado el usuario solicitado.");
    if (error instanceof AccountAlreadyActiveError) throw new HttpError(409, "La cuenta ya está activa.");
    throw error;
  }
}

export async function deactivateAdminUser(req, res) {
  validateRegistrationQuery(req);
  const id = validateId(req.params.id);
  validateDeactivation(req.body);
  try { res.json(await deactivateAccount(req.session.user, req.sessionID, id)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    if (error instanceof UserNotFoundError) throw new HttpError(404, "No se ha encontrado el usuario solicitado.");
    if (error instanceof AccountAlreadyInactiveError || error instanceof AdministrationConflictError) throw new HttpError(409, "No se puede desactivar esta cuenta.");
    throw error;
  }
}

export async function patchAdministration(req, res) {
  validateRegistrationQuery(req);
  const id = validateId(req.params.id);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const changes = validateAdministration(req.body);
  try { res.json(await changeAdministration(req.session.user, req.sessionID, id, changes)); }
  catch (error) {
    // Never implicitly save a session invalidated while waiting for transaction locks.
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    if (error instanceof AdministrationConflictError) throw new HttpError(409, "No puede retirarse ni sustituirse su propio rol de administrador general.");
    if (error instanceof UserNotFoundError) throw new HttpError(404, "No se ha encontrado el usuario solicitado.");
    if (error instanceof InvalidEstablishmentError) throw new HttpError(422, "El establecimiento asignado no existe.", {
      errors: [{ source: "body", field: "/managedEstablishmentId", code: "invalid_value", detail: "Debe indicar un establecimiento existente." }],
    });
    throw error;
  }
}

export async function listAdminUsers(req, res) {
  res.json(await listUsers(validateAdminUsersQuery(req)));
}

export async function getAdminUser(req, res) {
  validateRegistrationQuery(req);
  const user = await getUser(validateId(req.params.id));
  if (!user) throw new HttpError(404, "No se ha encontrado el usuario solicitado.");
  res.json(user);
}

export async function createUser(req, res) {
  const id = await req.runAccountRequest(async client => {
    if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
    validateRegistrationQuery(req);
    const data = validateRegistration(req.body);
    try { return await registerUser(data, client); }
    catch (error) {
      if (error instanceof DuplicateEmailError) throw new HttpError(409, "Ya existe una cuenta con ese correo electrónico.");
      throw error;
    }
  });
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
  catch (error) { credentialChangeError(req, error); }
  clearCredentialSession(req, res);
  res.json(profile);
}

export async function changeOwnPassword(req, res) {
  validateRegistrationQuery(req);
  if (!req.session.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validatePasswordChange(req.body);
  try { await changePassword(req.session.user, req.sessionID, data); }
  catch (error) { credentialChangeError(req, error); }
  clearCredentialSession(req, res);
  res.status(204).end();
}

function credentialChangeError(req, error) {
  // Suppress implicit saves after rollback or an uncertain COMMIT, without retrying.
  req.session = null;
  if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (error instanceof IncorrectPasswordError) throw new HttpError(403, "La contraseña actual no es correcta.");
  if (error instanceof DuplicateEmailError) throw new HttpError(409, "Ya existe una cuenta con ese correo electrónico.");
  throw error;
}

function clearCredentialSession(req, res) {
  // The transaction already deleted every authenticated SID. Do not save/destroy again.
  req.session = null;
  const cookie = res.locals.sessionCookie;
  res.clearCookie(cookie.name, cookie.options);
}
