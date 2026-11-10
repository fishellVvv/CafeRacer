import { HttpError } from "../../http/http-error.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { findPublishedRoute, listPublishedRoutes, listRoutePoints } from "./routes.repository.js";
import { toRouteDetail, toRouteSummary } from "./routes.mapper.js";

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
