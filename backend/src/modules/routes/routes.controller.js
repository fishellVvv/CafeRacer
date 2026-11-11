import { validateActivation } from "../users/users.validation.js";
import { createRoute, editRoute, replacePoints, changeRoutePublication } from "./routes.service.js";
import { validateRouteCreation, validatePoints } from "./routes.validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { findPublishedRoute, listPublishedRoutes, listRoutePoints, listManagedRoutes, findManagedRoute } from "./routes.repository.js";
import { toRouteDetail, toRouteSummary, toManagedRouteDetail, toManagedRouteSummary } from "./routes.mapper.js";

export async function listRoutes(req, res) {
  validateStrictEmptyQuery(req);
  res.json({ items: (await listPublishedRoutes()).map(toRouteSummary) });
}

export async function getRoute(req, res) {
  const id = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  const route = await findPublishedRoute(id);
  if (!route) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
  res.json(toRouteDetail(route, await listRoutePoints(id)));
}

export async function listManaged(req, res) {
  validateStrictEmptyQuery(req);
  const origin = req.params.id ? validateId(req.params.id) : null;
  res.json({ items: (await listManagedRoutes(origin)).map(toManagedRouteSummary) });
}

export async function getManaged(req, res) {
  const origin = req.params.routeId ? validateId(req.params.id) : null;
  const id = validateId(req.params.routeId || req.params.id);
  validateStrictEmptyQuery(req);
  const route = await findManagedRoute(id, origin);
  if (!route) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
  res.json(toManagedRouteDetail(route, await listRoutePoints(id)));
}

export async function postManagedRoute(req, res) {
  const originId = req.params.id === undefined ? null : validateId(req.params.id);
  validateStrictEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateRouteCreation(req.body);
  try {
    const route = await createRoute(req.session.user, req.sessionID, data, originId);
    const location = originId === null ? `/api/v1/admin/routes/${route.id}` : `/api/v1/establishments/${originId}/routes/${route.id}`;
    res.location(location).status(201).json(route);
  } catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function patchManagedRoute(req, res) {
  const originId = req.params.routeId === undefined ? null : validateId(req.params.id);
  const id = validateId(req.params.routeId ?? req.params.id);
  validateStrictEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const changes = validateRouteCreation(req.body, true);
  try { res.json(await editRoute(req.session.user, req.sessionID, id, changes, originId)); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function putRoutePoints(req, res) {
  const actor = await currentSessionUser(req.session?.user);
  if (!actor) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  const id = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const points = validatePoints(req.body);
  try { res.json({ items: await replacePoints(req.session.user, req.sessionID, id, points) }); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function changePublication(req, res) {
  const id = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  if ((Number(req.headers["content-length"] || 0) > 0 || req.headers["transfer-encoding"]) && !req.is("application/json"))
    throw new HttpError(415, "Se requiere contenido JSON.");
  validateActivation(req.body);
  try { res.json(await changeRoutePublication(req.session.user, req.sessionID, id, req.route.path.endsWith("/publish") ? "publish" : "withdraw")); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}
