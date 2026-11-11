import { validateMerchandiseQuery } from "./merchandise.validation.js";
import { HttpError } from "../../http/http-error.js";
import { validateActivation } from "../users/users.validation.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { findPublishedMerchandise, listPublishedMerchandise } from "./merchandise.repository.js";
import { toMerchandiseDetail, toMerchandiseSummary } from "./merchandise.mapper.js";

export async function listMerchandise(req, res) {
  const query = validateMerchandiseQuery(req);
  const rows = await listPublishedMerchandise(query);
  res.json({ items: rows.map(toMerchandiseSummary) });
}

export async function getMerchandise(req, res) {
  const id = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  const rows = await findPublishedMerchandise(id);
  if (rows.length === 0) throw new HttpError(404, "No se ha encontrado el producto solicitado.");
  res.json(toMerchandiseDetail(rows));
}

import { validateAdminMerchandiseBody, validateAdminMerchandiseQuery } from "./merchandise.validation.js";
import { findAdminMerchandise } from "./merchandise.repository.js";
import { toAdminMerchandise } from "./merchandise.mapper.js";
import { saveProduct, changeProductPublication } from "./merchandise.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";

export async function listAdminMerchandise(req, res) {
  const query = validateAdminMerchandiseQuery(req), rows = await findAdminMerchandise(undefined, query), groups = new Map();
  for (const row of rows) { if (!groups.has(row.mpr_id)) groups.set(row.mpr_id, []); groups.get(row.mpr_id).push(row); }
  res.json({ items: [...groups.values()].map(toAdminMerchandise) });
}

export async function getAdminMerchandise(req, res) {
  const id = validateId(req.params.id); validateStrictEmptyQuery(req);
  const rows = await findAdminMerchandise(undefined, { id });
  if (!rows.length) throw new HttpError(404, "No se ha encontrado el producto solicitado.");
  res.json(toAdminMerchandise(rows));
}

export async function saveAdminMerchandise(req, res) {
  const id = req.params.id === undefined ? null : validateId(req.params.id); validateStrictEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateAdminMerchandiseBody(req.body);
  try {
    const result = await saveProduct(req.session.user, req.sessionID, data, id);
    if (id === null) res.location(`/api/v1/admin/merchandise/${result.id}`).status(201);
    res.json(result);
  } catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function changeAdminMerchandisePublication(req, res) {
  const id = validateId(req.params.id); validateStrictEmptyQuery(req);
  if ((Number(req.headers["content-length"] || 0) > 0 || req.headers["transfer-encoding"]) && !req.is("application/json"))
    throw new HttpError(415, "Se requiere contenido JSON.");
  validateActivation(req.body);
  try { res.json(await changeProductPublication(req.session.user, req.sessionID, id, req.route.path.endsWith("/publish") ? "publish" : "withdraw")); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}
