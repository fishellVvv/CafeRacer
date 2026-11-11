import { requireGeneralAdministrator } from "../../middleware/authorization.js";
import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { getMerchandise, listMerchandise, listAdminMerchandise, getAdminMerchandise, saveAdminMerchandise, changeAdminMerchandisePublication } from "./merchandise.controller.js";

export const merchandiseRouter = Router();
merchandiseRouter.get("/", listMerchandise);
merchandiseRouter.get("/:id", getMerchandise);
merchandiseRouter.use((error, req, _res, next) => {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador no tiene un formato válido.", {
      errors: [{ source: "path", field: "id", code: "invalid_format",
        detail: "El identificador contiene una codificación de URL inválida." }],
    }));
  }
  next(error);
});

export const adminMerchandiseRouter = Router();
adminMerchandiseRouter.use(requireGeneralAdministrator);
adminMerchandiseRouter.get("/", listAdminMerchandise);
adminMerchandiseRouter.get("/:id", getAdminMerchandise);
adminMerchandiseRouter.post("/", json({ strict: false }), saveAdminMerchandise);
adminMerchandiseRouter.patch("/:id", json({ strict: false }), saveAdminMerchandise);
adminMerchandiseRouter.post("/:id/publish", json({ strict: false }), changeAdminMerchandisePublication);
adminMerchandiseRouter.post("/:id/withdraw", json({ strict: false }), changeAdminMerchandisePublication);
adminMerchandiseRouter.use((error, req, _res, next) => {
  if (error instanceof URIError && error.status === 400 && !req.route) return next(new HttpError(400, "El identificador no tiene un formato válido."));
  next(error);
});
