import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { getRoute, listRoutes } from "./routes.controller.js";

export const routesRouter = Router();

routesRouter.get("/", listRoutes);
routesRouter.get("/:id", getRoute);
routesRouter.use((error, req, _res, next) => {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador no tiene un formato válido.", {
      errors: [{ source: "path", field: "id", code: "invalid_format",
        detail: "El identificador contiene una codificación de URL inválida." }],
    }));
  }
  next(error);
});
