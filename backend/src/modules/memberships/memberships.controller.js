import { validateEmptyQuery } from "../../http/validation.js";
import { HttpError } from "../../http/http-error.js";
import { membershipPlans, getMembershipQuote, getMembership, MembershipAuthenticationError } from "./memberships.service.js";
import { validateQuoteQuery } from "./memberships.validation.js";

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
