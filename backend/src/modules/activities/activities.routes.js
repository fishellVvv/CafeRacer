import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { getEvent, getOrganizedRide, listActivities } from "./activities.controller.js";

export const activitiesRouter = Router();
activitiesRouter.get("/", listActivities);

export const eventsRouter = Router();
export const organizedRidesRouter = Router();
eventsRouter.get("/:id", getEvent);
organizedRidesRouter.get("/:id", getOrganizedRide);

function invalidPathEncoding(error, req, _res, next) {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador no tiene un formato válido.", {
      errors: [{ source: "path", field: "id", code: "invalid_format",
        detail: "El identificador contiene una codificación de URL inválida." }],
    }));
  }
  next(error);
}
eventsRouter.use(invalidPathEncoding);
organizedRidesRouter.use(invalidPathEncoding);
