import { HttpError } from "../../http/http-error.js";
import { toEstablishmentDetail } from "./establishment-detail.mapper.js";
import {
  findActiveEstablishment, listEstablishmentServices,
} from "./get-establishment.repository.js";
import {
  validateEstablishmentId, validateEstablishmentsQuery,
} from "./establishments.validation.js";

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
