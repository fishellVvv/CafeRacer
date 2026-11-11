import { HttpError } from "../../http/http-error.js";
import { validateId, validateEmptyQuery, validatePaginationQuery, idSchema } from "../../http/validation.js";
import { InsufficientCreditsError } from "../credits/credits.service.js";
import { confirmReservation, cancelReservation, cancelAdministrativeReservation, listOwnReservations, getOwnReservation, getManagedReservations, ReservationError } from "./reservations.service.js";
import { validateConfirmationBody, validateAdministrativeCancellation } from "./reservations.validation.js";
import { toParkingReservationDetail, toEventReservationDetail, toRideReservationDetail } from "./reservations.mapper.js";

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

export async function getEstablishmentReservations(req, res) {
  const establishmentId = validateId(req.params.id);
  const reservationId = req.params.reservationId === undefined ? null : validateId(req.params.reservationId, "reservationId");
  let pagination = null;
  if (reservationId === null) {
    const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
    const type = params.getAll("resourceType"), id = params.getAll("resourceId");
    if (type.length > 1 || id.length > 1 || type.length !== id.length ||
      (type.length && (!["event", "ride", "parking"].includes(type[0]) || !idSchema.safeParse(id[0]).success)))
      throw new HttpError(400, "Los filtros de recurso no son válidos.");
    params.delete("resourceType"); params.delete("resourceId");
    pagination = { ...validatePaginationQuery({ originalUrl: `/?${params}` }), ...(type.length ? { resourceType: type[0], resourceId: id[0] } : {}) };
  } else validateEmptyQuery(req);
  try { res.json(await getManagedReservations(req.session?.user, establishmentId, pagination, reservationId)); }
  catch (error) {
    if (error instanceof ReservationError) {
      const problems = { authentication: [401, "Se requiere una sesión autenticada válida."],
        forbidden: [403, "La cuenta no tiene permiso para consultar reservas."], notFound: [404, "No se ha encontrado la reserva solicitada."] };
      if (problems[error.reason]) throw new HttpError(...problems[error.reason]);
    }
    throw error;
  }
}

export async function postAdministrativeCancellation(req, res) {
  const establishmentId = validateId(req.params.id), id = validateId(req.params.reservationId, "reservationId");
  validateEmptyQuery(req);
  if (!req.session?.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  const hasBody = req.headers["transfer-encoding"] !== undefined || Number(req.headers["content-length"]) > 0;
  if (hasBody && !req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON cuando se envía un cuerpo.");
  const { reason } = validateAdministrativeCancellation(req.body);
  try { res.json(await cancelAdministrativeReservation(req.session.user, req.sessionID, establishmentId, id, reason)); }
  catch (error) {
    req.session = null;
    if (error instanceof ReservationError) {
      const problems = { authentication: [401, "Se requiere una sesión autenticada válida."], forbidden: [403, "La cuenta no tiene permiso para cancelar reservas."],
        notFound: [404, "No se ha encontrado la reserva solicitada."], unavailable: [409, "La reserva no admite cancelación en su estado o plazo actual."],
        resourceChanged: [409, "El recurso ha cambiado. Consulta la reserva antes de intentarlo de nuevo."] };
      if (problems[error.reason]) throw new HttpError(...problems[error.reason]);
    }
    throw error;
  }
}

export async function postOwnCancellation(req, res) {
  const id = validateId(req.params.reservationId, "reservationId");
  validateEmptyQuery(req);
  if (!req.session?.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  validateConfirmationBody(req.body);
  try { res.json(await cancelReservation(req.session.user, req.sessionID, id)); }
  catch (error) {
    req.session = null;
    if (error instanceof ReservationError) {
      const problems = { authentication: [401, "Se requiere una sesión autenticada válida."], forbidden: [403, "La cuenta no tiene permiso para cancelar reservas."],
        notFound: [404, "No se ha encontrado la reserva solicitada."], unavailable: [409, "La reserva no admite cancelación en su estado o plazo actual."],
        resourceChanged: [409, "El recurso ha cambiado. Consulta la reserva antes de intentarlo de nuevo."] };
      if (problems[error.reason]) throw new HttpError(...problems[error.reason]);
    }
    throw error;
  }
}

export async function postParkingReservation(req, res) { return postReservation(req, res, "parking"); }
export async function postEventReservation(req, res) { return postReservation(req, res, "event"); }
export async function postRideReservation(req, res) { return postReservation(req, res, "ride"); }

async function postReservation(req, res, type) {
  const blockId = validateId(type === "event" ? req.params.eventId : type === "ride" ? req.params.rideId : req.params.blockId);
  validateEmptyQuery(req);
  if (!req.session?.user) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  validateConfirmationBody(req.body);
  try {
    const reservation = await confirmReservation(req.session.user, req.sessionID, { resourceType: type, resourceId: blockId });
    res.status(201).location(`/api/v1/me/reservations/${reservation.rsv_id}`).json((type === "event" ? toEventReservationDetail : type === "ride" ? toRideReservationDetail : toParkingReservationDetail)(reservation));
  } catch (error) {
    // Never resave a session revoked while confirmation waited for its locks.
    req.session = null;
    if (error instanceof InsufficientCreditsError) throw new HttpError(409, "El saldo disponible es insuficiente para confirmar la reserva.");
    if (error instanceof ReservationError) {
      const problems = {
        authentication: [401, "Se requiere una sesión autenticada válida."],
        forbidden: [403, "La cuenta no tiene permiso para confirmar la reserva."],
        invalidInput: [422, "Los datos de confirmación no son válidos."],
        membership: [403, "Se requiere una membresía activa para reservar este recurso."],
        notFound: [404, type === "event" ? "No se ha encontrado el evento solicitado." : type === "ride" ? "No se ha encontrado la salida solicitada." : "No se ha encontrado el bloque de aparcamiento."],
        unavailable: [409, type === "event" ? "El evento no admite nuevas reservas en su estado o plazo actual." : type === "ride" ? "La salida no admite nuevas reservas en su estado o plazo actual." : "El bloque no admite nuevas reservas en su estado o plazo actual."],
        full: [409, "No quedan plazas disponibles."],
        duplicate: [409, "Ya existe una reserva confirmada del titular para este recurso."],
        resourceChanged: [409, type === "event" ? "El evento ha cambiado de establecimiento. Consulta su estado antes de intentarlo de nuevo." : type === "ride" ? "La salida ha cambiado. Consulta su estado antes de intentarlo de nuevo." : "El bloque ha cambiado de establecimiento. Consulta su estado antes de intentarlo de nuevo."],
      };
      if (problems[error.reason]) throw new HttpError(...problems[error.reason]);
    }
    throw error;
  }
}
