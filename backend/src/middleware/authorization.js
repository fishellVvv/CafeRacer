import { HttpError } from "../http/http-error.js";
import { currentSessionUser } from "../modules/auth/auth.service.js";
import { validateId } from "../http/validation.js";

export function authorizeEstablishmentManagement(user, establishmentId) {
  if (user.administrativeRole !== "general_administrator" &&
      !(user.administrativeRole === "establishment_manager" && user.managedEstablishmentId === establishmentId)) {
    throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
  }
}

export async function requireEstablishmentManagement(req, _res, next) {
  const user = await currentSessionUser(req.session?.user);
  if (!user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  authorizeEstablishmentManagement(user, validateId(req.params.id));
  next();
}

export async function requireAssignedManager(req, _res, next) {
  const user = await currentSessionUser(req.session?.user);
  if (!user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (user.administrativeRole !== "establishment_manager" || user.managedEstablishmentId !== validateId(req.params.id)) {
    throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
  }
  next();
}

export async function requireGeneralAdministrator(req, _res, next) {
  const user = await currentSessionUser(req.session?.user);
  if (!user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  if (user.administrativeRole !== "general_administrator") {
    throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
  }
  next();
}
