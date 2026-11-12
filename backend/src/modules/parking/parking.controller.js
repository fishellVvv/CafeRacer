import { validateConfirmationBody } from "../reservations/reservations.validation.js";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateEmptyQuery } from "../../http/validation.js";
import { validateAvailabilityQuery, validateParkingBody } from "./parking.validation.js";
import { getParkingAvailability, getManagedParking, saveParkingBlock, cancelParkingBlock, ParkingError } from "./parking.service.js";

export async function getAvailability(req, res) {
  const establishmentId = validateId(req.params.establishmentId), date = validateAvailabilityQuery(req);
  try { res.json(await getParkingAvailability(req.session?.user, establishmentId, date)); }
  catch (error) { parkingError(error); }
}

export async function getManagement(req, res) {
  const establishmentId = validateId(req.params.establishmentId);
  const blockId = req.params.blockId === undefined ? null : validateId(req.params.blockId);
  validateEmptyQuery(req);
  try { res.json(await getManagedParking(req.session?.user, establishmentId, blockId)); }
  catch (error) { parkingError(error); }
}

export async function saveBlock(req, res) {
  const establishmentId = validateId(req.params.establishmentId);
  const blockId = req.params.blockId === undefined ? null : validateId(req.params.blockId);
  validateEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateParkingBody(req.body, blockId !== null);
  try {
    const result = await saveParkingBlock(req.session?.user, req.sessionID, establishmentId, data, blockId);
    if (blockId === null) res.location(`/api/v1/establishments/${result.establishmentId}/parking-blocks/${result.id}`);
    res.status(blockId === null ? 201 : 200).json(result);
  } catch (error) {
    // Do not resave a session revoked while waiting for transactional locks.
    req.session = null;
    parkingError(error);
  }
}

export async function cancelBlock(req, res) {
  const establishmentId = validateId(req.params.establishmentId), blockId = validateId(req.params.blockId);
  validateEmptyQuery(req);
  const hasBody = req.headers["transfer-encoding"] !== undefined || Number(req.headers["content-length"]) > 0;
  if (hasBody && !req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON cuando se envía un cuerpo.");
  validateConfirmationBody(req.body);
  try { res.json(await cancelParkingBlock(req.session?.user, req.sessionID, establishmentId, blockId)); }
  catch (error) { req.session = null; parkingError(error); }
}

function parkingError(error) {
  if (!(error instanceof ParkingError)) throw error;
  const problems = {
    authentication: [401, "Se requiere una sesión autenticada válida."],
    forbidden: [403, "No dispone de permisos para realizar esta operación."],
    notFound: [404, "No se ha encontrado el recurso solicitado."],
    conflict: [409, "El bloque entra en conflicto con su estado, sus reservas o con otra franja."],
    invalidDestination: [422, "El establecimiento de destino no es válido."],
    invalidInterval: [422, "El fin debe ser posterior al inicio del bloque."],
  };
  const [status, message] = problems[error.reason];
  const field = error.reason === "invalidDestination" ? "/establishmentId" : error.reason === "invalidInterval" ? "/endsAt" : null;
  throw new HttpError(status, message, field ? { errors: [{ source: "body", field, code: "invalid_value", detail: message }] } : {});
}
