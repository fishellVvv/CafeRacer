import { validateMerchandiseQuery } from "./merchandise.validation.js";
import { HttpError } from "../../http/http-error.js";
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
