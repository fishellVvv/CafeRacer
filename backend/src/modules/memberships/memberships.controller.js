import { validateEmptyQuery, validateId, validatePaginationQuery } from "../../http/validation.js";
import { HttpError } from "../../http/http-error.js";
import { membershipPlans, getMembershipQuote, getMembership, listMembershipRequests, createMembershipRequest, changeMembershipRequest, MembershipAuthenticationError, MembershipRequestConflictError, MembershipRequestNotFoundError } from "./memberships.service.js";
import { validateQuoteQuery, validateMembershipRequest, validateMembershipConfirmation } from "./memberships.validation.js";
import { confirmMembershipRequest } from "./memberships.service.js";

export async function confirmAdminMembershipRequest(req, res) {
  validateEmptyQuery(req);
  const id = validateId(req.params.id);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const { conditionsVersion } = validateMembershipConfirmation(req.body);
  try { res.json(await confirmMembershipRequest(req.session.user, req.sessionID, id, conditionsVersion)); }
  catch (error) { membershipRequestError(req, error); }
}

export async function listAdminMembershipRequests(req, res) {
  res.json(await listMembershipRequests(validatePaginationQuery(req)));
}

export function listMembershipPlans(req, res) {
  validateEmptyQuery(req);
  res.json({ items: membershipPlans });
}

export async function getOwnMembershipQuote(req, res) {
  const plan = validateQuoteQuery(req);
  try { res.json(await getMembershipQuote(req.session?.user, plan)); }
  catch (error) {
    if (error instanceof MembershipAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function getOwnMembership(req, res) {
  validateEmptyQuery(req);
  try { res.json(await getMembership(req.session?.user)); }
  catch (error) {
    if (error instanceof MembershipAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function postMembershipRequest(req, res) {
  validateEmptyQuery(req);
  if (!req.session?.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateMembershipRequest(req.body);
  try { res.status(201).json(await createMembershipRequest(req.session.user, req.sessionID, data)); }
  catch (error) { membershipRequestError(req, error); }
}

export async function patchMembershipRequest(req, res) {
  validateEmptyQuery(req);
  const id = validateId(req.params.id);
  if (!req.session?.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateMembershipRequest(req.body, true);
  try { res.json(await changeMembershipRequest(req.session.user, req.sessionID, id, data)); }
  catch (error) { membershipRequestError(req, error); }
}

function membershipRequestError(req, error) {
  // Do not implicitly save a session revoked while the transaction was waiting.
  req.session = null;
  if (error instanceof MembershipAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (error instanceof MembershipRequestNotFoundError) throw new HttpError(404, "No se ha encontrado la solicitud indicada.");
  if (error instanceof MembershipRequestConflictError) throw new HttpError(409, "Existe una solicitud pendiente o su estado, versión o condiciones han cambiado. Consulta los datos antes de volver a intentarlo.");
  throw error;
}
