import { HttpError } from "../../http/http-error.js";
import { toEstablishmentSummary, toEstablishmentDetail } from "./establishments.mapper.js";
import { listActiveEstablishments, findActiveEstablishment, listEstablishmentServices, listAdministrativeEstablishments } from "./establishments.repository.js";
import { validateEstablishmentId, validateEstablishmentsQuery } from "./establishments.validation.js";

export async function listAdminEstablishments(req, res) {
  validateEstablishmentsQuery(req);
  res.json({ items: await listAdministrativeEstablishments() });
}

export async function listEstablishments(req, res) {
  validateEstablishmentsQuery(req);

  const rows = await listActiveEstablishments();
  res.json({ items: rows.map(toEstablishmentSummary) });
}

export async function getEstablishment(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);

  const establishment = await findActiveEstablishment(id);
  if (!establishment) {
    throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
  }

  const services = await listEstablishmentServices(id);
  res.json(toEstablishmentDetail(establishment, services));
}
