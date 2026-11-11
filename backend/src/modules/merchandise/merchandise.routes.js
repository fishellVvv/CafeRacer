import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { getMerchandise, listMerchandise } from "./merchandise.controller.js";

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
