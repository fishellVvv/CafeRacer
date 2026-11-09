import { HttpError } from "../../http/http-error.js";
import { validateEmptyQuery } from "../../http/validation.js";
import { getPersonalBalance, CreditAuthenticationError, CreditAccountNotFoundError } from "./credits.service.js";

export async function getOwnBalance(req, res) {
  validateEmptyQuery(req);
  try { res.json(await getPersonalBalance(req.session?.user)); }
  catch (error) {
    if (error instanceof CreditAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    if (error instanceof CreditAccountNotFoundError) throw new HttpError(404, "No se ha encontrado la cuenta de créditos.");
    throw error;
  }
}
