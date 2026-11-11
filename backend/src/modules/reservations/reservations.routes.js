import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { postParkingReservation, postEventReservation, postRideReservation, postOwnCancellation, getOwnReservations } from "./reservations.controller.js";

export const ownReservationsRouter = Router();
ownReservationsRouter.get("/", getOwnReservations);
ownReservationsRouter.get("/:reservationId", getOwnReservations);

export const parkingReservationsRouter = Router();
function confirmationMedia(req, _res, next) {
  const hasBody = req.headers["transfer-encoding"] !== undefined || Number(req.headers["content-length"]) > 0;
  if (hasBody && !req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON cuando se envía un cuerpo.");
  next();
}
ownReservationsRouter.post("/:reservationId/cancel", confirmationMedia, json({ strict: false }), postOwnCancellation);
parkingReservationsRouter.post("/:blockId/reservations", confirmationMedia, json({ strict: false }), postParkingReservation);
export const eventReservationsRouter = Router();
eventReservationsRouter.post("/:eventId/reservations", confirmationMedia, json({ strict: false }), postEventReservation);
export const rideReservationsRouter = Router();
rideReservationsRouter.post("/:rideId/reservations", confirmationMedia, json({ strict: false }), postRideReservation);

function invalidReservationPath(error, req, _res, next) {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador contiene una codificación de URL inválida.", {
      errors: [{ source: "path", field: "id", code: "invalid_format", detail: "El identificador no tiene un formato válido." }],
    }));
  }
  next(error);
}
parkingReservationsRouter.use(invalidReservationPath);
eventReservationsRouter.use(invalidReservationPath);
rideReservationsRouter.use(invalidReservationPath);
ownReservationsRouter.use(invalidReservationPath);
