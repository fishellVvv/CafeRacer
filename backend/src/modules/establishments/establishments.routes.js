import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { listEstablishments, getEstablishment, listAdminEstablishments } from "./establishments.controller.js";
import { establishmentCreditsRouter, adminEstablishmentCreditsRouter } from "../credits/credits.routes.js";
import { requireGeneralAdministrator } from "../../middleware/authorization.js";
import { parkingRouter } from "../parking/parking.routes.js";

export const adminEstablishmentsRouter = Router();
adminEstablishmentsRouter.use(requireGeneralAdministrator);
adminEstablishmentsRouter.use(adminEstablishmentCreditsRouter);
adminEstablishmentsRouter.get("/", listAdminEstablishments);

export const establishmentsRouter = Router();

establishmentsRouter.get("/", listEstablishments);
establishmentsRouter.get("/:id", getEstablishment);
establishmentsRouter.use(establishmentCreditsRouter);
establishmentsRouter.use(parkingRouter);

// Express decodes route parameters before the controller (and Zod) can run.
establishmentsRouter.use((error, req, _res, next) => {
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
});
