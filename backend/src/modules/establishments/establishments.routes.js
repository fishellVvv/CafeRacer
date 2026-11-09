import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { listEstablishments, getEstablishment } from "./establishments.controller.js";
import { establishmentCreditsRouter } from "../credits/credits.routes.js";

export const establishmentsRouter = Router();

establishmentsRouter.get("/", listEstablishments);
establishmentsRouter.get("/:id", getEstablishment);
establishmentsRouter.use(establishmentCreditsRouter);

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
