import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { postParkingReservation, getOwnReservations } from "./reservations.controller.js";

export const ownReservationsRouter = Router();
ownReservationsRouter.get("/", getOwnReservations);
ownReservationsRouter.get("/:reservationId", getOwnReservations);

export const parkingReservationsRouter = Router();
parkingReservationsRouter.post("/:blockId/reservations", (req, _res, next) => {
  // The JSON parser otherwise ignores bodies sent with an unsupported media type.
  const hasBody = req.headers["transfer-encoding"] !== undefined || Number(req.headers["content-length"]) > 0;
  if (hasBody && !req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON cuando se envía un cuerpo.");
  next();
}, json({ strict: false }), postParkingReservation);

function invalidReservationPath(error, req, _res, next) {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador contiene una codificación de URL inválida.", {
      errors: [{ source: "path", field: "id", code: "invalid_format", detail: "El identificador no tiene un formato válido." }],
    }));
  }
  next(error);
}
parkingReservationsRouter.use(invalidReservationPath);
ownReservationsRouter.use(invalidReservationPath);
