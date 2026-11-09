import process from "node:process";
import { timingSafeEqual } from "node:crypto";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateEmptyQuery, validatePaginationQuery } from "../../http/validation.js";
import { processMembershipCredits, getPersonalBalance, getUserBalance, getUserMovements, getPersonalMovements, getEstablishmentBalance, getEstablishmentMovements, CreditAuthenticationError, CreditAccountNotFoundError, CreditAuthorizationError } from "./credits.service.js";

export async function runMembershipCredits(req, res, next) {
  res.set("Cache-Control", "no-store");
  // Express also matches HEAD to GET; only the documented GET may trigger processing.
  if (req.method !== "GET") return next();
  const secret = process.env.CRON_SECRET;
  if (!secret?.trim()) throw new HttpError(503, "El servicio no está disponible temporalmente.");
  const token = req.get("authorization")?.match(/^Bearer (.+)$/iu)?.[1];
  const supplied = Buffer.from(token ?? ""), expected = Buffer.from(secret);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    throw new HttpError(401, "Se requiere autorización válida.");
  }
  await processMembershipCredits();
  res.status(204).end();
}

export async function getOwnBalance(req, res) {
  validateEmptyQuery(req);
  try { res.json(await getPersonalBalance(req.session?.user)); }
  catch (error) { creditError(error); }
}

export async function getAdminBalance(req, res) {
  const id = validateId(req.params.id);
  validateEmptyQuery(req);
  try { res.json(await getUserBalance(id)); }
  catch (error) { creditError(error); }
}

export async function getAdminMovements(req, res) {
  const id = validateId(req.params.id);
  const pagination = validatePaginationQuery(req);
  try { res.json(await getUserMovements(id, pagination)); }
  catch (error) { creditError(error); }
}

export async function getOwnMovements(req, res) {
  const pagination = validatePaginationQuery(req);
  try { res.json(await getPersonalMovements(req.session?.user, pagination)); }
  catch (error) { creditError(error); }
}

export async function getPromotionalBalance(req, res) {
  const id = validateId(req.params.id);
  validateEmptyQuery(req);
  try { res.json(await getEstablishmentBalance(req.session?.user, id)); }
  catch (error) { creditError(error); }
}

export async function getPromotionalMovements(req, res) {
  const id = validateId(req.params.id);
  const pagination = validatePaginationQuery(req);
  try { res.json(await getEstablishmentMovements(req.session?.user, id, pagination)); }
  catch (error) { creditError(error); }
}

function creditError(error) {
  if (error instanceof CreditAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (error instanceof CreditAccountNotFoundError) throw new HttpError(404, "No se ha encontrado la cuenta de créditos.");
  if (error instanceof CreditAuthorizationError) throw new HttpError(403, "No dispone de permisos para consultar los créditos de este establecimiento.");
  throw error;
}
