import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { getRoute, listRoutes, listManaged, getManaged, postManagedRoute, patchManagedRoute, putRoutePoints, changePublication } from "./routes.controller.js";

import { requireGeneralAdministrator } from "../../middleware/authorization.js";

export const adminRoutesRouter = Router();
adminRoutesRouter.use(requireGeneralAdministrator);
adminRoutesRouter.get("/", listManaged);
adminRoutesRouter.post("/", json({ strict: false }), postManagedRoute);
adminRoutesRouter.get("/:id", getManaged);
adminRoutesRouter.patch("/:id", json({ strict: false }), patchManagedRoute);
adminRoutesRouter.post("/:id/publish", json({ strict: false }), changePublication);
adminRoutesRouter.post("/:id/withdraw", json({ strict: false }), changePublication);

export const routesRouter = Router();

routesRouter.get("/", listRoutes);
routesRouter.get("/:id", getRoute);
routesRouter.put("/:id/points", json({ strict: false }), putRoutePoints);
routesRouter.use((error, req, _res, next) => {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador no tiene un formato válido.", {
      errors: [{ source: "path", field: "id", code: "invalid_format",
        detail: "El identificador contiene una codificación de URL inválida." }],
    }));
  }
  next(error);
});
