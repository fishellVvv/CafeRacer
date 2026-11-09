import { HttpError } from "../../http/http-error.js";
import { validateEmptyQuery, validatePaginationQuery } from "../../http/validation.js";
import { getPersonalBalance, getPersonalMovements, CreditAuthenticationError, CreditAccountNotFoundError } from "./credits.service.js";

export async function getOwnBalance(req, res) {
  validateEmptyQuery(req);
  try { res.json(await getPersonalBalance(req.session?.user)); }
  catch (error) { creditError(error); }
}

export async function getOwnMovements(req, res) {
  const pagination = validatePaginationQuery(req);
  try { res.json(await getPersonalMovements(req.session?.user, pagination)); }
  catch (error) { creditError(error); }
}

function creditError(error) {
  if (error instanceof CreditAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (error instanceof CreditAccountNotFoundError) throw new HttpError(404, "No se ha encontrado la cuenta de créditos.");
  throw error;
}
