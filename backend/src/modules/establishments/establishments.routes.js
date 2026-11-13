import { getEstablishmentDashboard } from "../dashboards/dashboards.controller.js";
import { getEstablishmentReservations, postAdministrativeCancellation } from "../reservations/reservations.controller.js";
import { cancelPrivateActivity, changePrivateActivityPublication, patchPrivateRide, listPrivateRides, getPrivateRide, postPrivateRide, requireEventManagement, listPrivateEvents, getPrivateEvent, mutatePrivateEvent } from "../activities/activities.controller.js";
import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { listEstablishments, getEstablishment, listAdminEstablishments, getAdminEstablishment, listAdminServiceTypes, postAdminEstablishment, patchAdminEstablishment, saveAdminService, getOperational, patchOperational, activateAdminEstablishment, deactivateAdminEstablishment } from "./establishments.controller.js";
import { establishmentCreditsRouter, adminEstablishmentCreditsRouter } from "../credits/credits.routes.js";
import { requireGeneralAdministrator, requireEstablishmentManagement, requireAssignedManager } from "../../middleware/authorization.js";
import { listManaged, getManaged, postManagedRoute, patchManagedRoute } from "../routes/routes.controller.js";
import { parkingRouter } from "../parking/parking.routes.js";

export const adminEstablishmentsRouter = Router();
adminEstablishmentsRouter.use(requireGeneralAdministrator);
adminEstablishmentsRouter.use(adminEstablishmentCreditsRouter);
adminEstablishmentsRouter.get("/", listAdminEstablishments);
adminEstablishmentsRouter.post("/", json({ strict: false }), postAdminEstablishment);
adminEstablishmentsRouter.get("/:id", getAdminEstablishment);
adminEstablishmentsRouter.patch("/:id", json({ strict: false }), patchAdminEstablishment);
adminEstablishmentsRouter.post("/:id/services", json({ strict: false }), saveAdminService);
adminEstablishmentsRouter.post("/:id/activate", json({ strict: false }), activateAdminEstablishment);
adminEstablishmentsRouter.post("/:id/deactivate", json({ strict: false }), deactivateAdminEstablishment);
adminEstablishmentsRouter.patch("/:id/services/:serviceId", json({ strict: false }), saveAdminService);

export const adminServiceTypesRouter = Router();
adminServiceTypesRouter.use(requireGeneralAdministrator);
adminServiceTypesRouter.get("/", listAdminServiceTypes);

export const establishmentsRouter = Router();

establishmentsRouter.get("/", listEstablishments);
establishmentsRouter.get("/:id/dashboard", requireEstablishmentManagement, getEstablishmentDashboard);
establishmentsRouter.get("/:id/reservations", getEstablishmentReservations);
establishmentsRouter.get("/:id/reservations/:reservationId", getEstablishmentReservations);
establishmentsRouter.post("/:id/reservations/:reservationId/cancel", json({ strict: false }), postAdministrativeCancellation);
establishmentsRouter.get("/:id/operational-info", requireEstablishmentManagement, getOperational);
establishmentsRouter.patch("/:id/operational-info", requireEstablishmentManagement, json({ strict: false }), patchOperational);
establishmentsRouter.patch("/:id/services/:serviceId/availability", requireEstablishmentManagement, json({ strict: false }), patchOperational);
establishmentsRouter.get("/:id/routes", requireEstablishmentManagement, listManaged);
establishmentsRouter.post("/:id/routes", requireAssignedManager, json({ strict: false }), postManagedRoute);
establishmentsRouter.get("/:id/routes/:routeId", requireEstablishmentManagement, getManaged);
establishmentsRouter.patch("/:id/routes/:routeId", requireAssignedManager, json({ strict: false }), patchManagedRoute);
establishmentsRouter.get("/:id/events", requireEventManagement, listPrivateEvents);
establishmentsRouter.post("/:id/events", requireEventManagement, json({ strict: false }), mutatePrivateEvent);
establishmentsRouter.get("/:id/events/:eventId", requireEventManagement, getPrivateEvent);
establishmentsRouter.patch("/:id/events/:eventId", requireEventManagement, json({ strict: false }), mutatePrivateEvent);
establishmentsRouter.get("/:id/organized-rides", requireEventManagement, listPrivateRides);
establishmentsRouter.post("/:id/organized-rides", requireEventManagement, json({ strict: false }), postPrivateRide);
establishmentsRouter.get("/:id/organized-rides/:rideId", requireEventManagement, getPrivateRide);
establishmentsRouter.patch("/:id/organized-rides/:rideId", requireEventManagement, json({ strict: false }), patchPrivateRide);
establishmentsRouter.post("/:id/organized-rides/:rideId/cancel", requireEventManagement, json({ strict: false }), cancelPrivateActivity);
establishmentsRouter.post("/:id/events/:eventId/cancel", requireEventManagement, json({ strict: false }), cancelPrivateActivity);
establishmentsRouter.post("/:id/events/:eventId/publish", requireEventManagement, json({ strict: false }), changePrivateActivityPublication);
establishmentsRouter.post("/:id/events/:eventId/withdraw", requireEventManagement, json({ strict: false }), changePrivateActivityPublication);
establishmentsRouter.post("/:id/organized-rides/:rideId/publish", requireEventManagement, json({ strict: false }), changePrivateActivityPublication);
establishmentsRouter.post("/:id/organized-rides/:rideId/withdraw", requireEventManagement, json({ strict: false }), changePrivateActivityPublication);
establishmentsRouter.get("/:id", getEstablishment);
establishmentsRouter.use(establishmentCreditsRouter);
establishmentsRouter.use(parkingRouter);

// Express decodes route parameters before the controller (and Zod) can run.
function handleMalformedId(error, req, _res, next) {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador no tiene un formato válido.", {
      errors: [{
        source: "path",
        field: "id",
        code: "invalid_format",
        detail: "El identificador contiene una codificación de URL inválida.",
      }],
    }));
  }
  next(error);
}
establishmentsRouter.use(handleMalformedId);
adminEstablishmentsRouter.use(handleMalformedId);
