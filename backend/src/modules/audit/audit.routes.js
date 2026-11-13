import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { requireGeneralAdministrator } from "../../middleware/authorization.js";
import { getOperationRecords, getOperationRecordDetail } from "./audit.controller.js";

export const auditRouter = Router();
auditRouter.use(requireGeneralAdministrator);
auditRouter.get("/", getOperationRecords);
auditRouter.get("/:recordId", getOperationRecordDetail);
auditRouter.use((error, req, _res, next) => {
  if (error instanceof URIError && error.status === 400 && !req.route)
    return next(new HttpError(400, "El identificador contiene una codificación de URL inválida.", {
      errors: [{ source: "path", field: "recordId", code: "invalid_format", detail: "El identificador no tiene un formato válido." }],
    }));
  next(error);
});
