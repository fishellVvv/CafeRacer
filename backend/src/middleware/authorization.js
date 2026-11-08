import { HttpError } from "../http/http-error.js";
import { currentSessionUser } from "../modules/auth/auth.service.js";

export async function requireGeneralAdministrator(req, _res, next) {
  const user = await currentSessionUser(req.session?.user);
  if (!user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (user.administrativeRole !== "general_administrator") {
    throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
  }
  next();
}
