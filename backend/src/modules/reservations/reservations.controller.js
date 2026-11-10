import { HttpError } from "../../http/http-error.js";
import { validateId, validateEmptyQuery, validatePaginationQuery } from "../../http/validation.js";
import { InsufficientCreditsError } from "../credits/credits.service.js";
import { confirmReservation, listOwnReservations, getOwnReservation, ReservationError } from "./reservations.service.js";
import { validateConfirmationBody } from "./reservations.validation.js";
import { toParkingReservationDetail } from "./reservations.mapper.js";

export async function getOwnReservations(req, res) {
  const reservationId = req.params.reservationId === undefined ? null : validateId(req.params.reservationId);
  const pagination = reservationId === null ? validatePaginationQuery(req) : validateEmptyQuery(req);
  try {
    res.json(reservationId === null ? await listOwnReservations(req.session?.user, pagination)
      : await getOwnReservation(req.session?.user, reservationId));
  } catch (error) {
    if (error instanceof ReservationError) {
      const problems = {
        authentication: [401, "Se requiere una sesión autenticada válida."],
        forbidden: [403, "La cuenta no tiene permiso para consultar reservas."],
        notFound: [404, "No se ha encontrado la reserva solicitada."],
      };
      if (problems[error.reason]) throw new HttpError(...problems[error.reason]);
    }
    throw error;
  }
}

export async function postParkingReservation(req, res) {
  const blockId = validateId(req.params.blockId);
  validateEmptyQuery(req);
  if (!req.session?.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  validateConfirmationBody(req.body);
  try {
    const reservation = await confirmReservation(req.session.user, req.sessionID, { resourceType: "parking", resourceId: blockId });
    res.status(201).location(`/api/v1/me/reservations/${reservation.rsv_id}`).json(toParkingReservationDetail(reservation));
  } catch (error) {
    // Never resave a session revoked while confirmation waited for its locks.
    req.session = null;
    if (error instanceof InsufficientCreditsError) throw new HttpError(409, "El saldo disponible es insuficiente para confirmar la reserva.");
    if (error instanceof ReservationError) {
      const problems = {
        authentication: [401, "Se requiere una sesión autenticada válida."],
        forbidden: [403, "La cuenta no tiene permiso para confirmar la reserva."],
        invalidInput: [422, "Los datos de confirmación no son válidos."],
        notFound: [404, "No se ha encontrado el bloque de aparcamiento."],
        unavailable: [409, "El bloque no admite nuevas reservas en su estado o plazo actual."],
        full: [409, "No quedan plazas disponibles en el bloque."],
        duplicate: [409, "Ya existe una reserva confirmada del titular para este bloque."],
        resourceChanged: [409, "El bloque ha cambiado de establecimiento. Consulta su estado antes de intentarlo de nuevo."],
      };
      if (problems[error.reason]) throw new HttpError(...problems[error.reason]);
    }
    throw error;
  }
}
