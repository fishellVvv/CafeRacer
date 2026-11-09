import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { runMembershipCredits, getOwnBalance, getAdminBalance, getAdminMovements, getOwnMovements, getPromotionalBalance, getPromotionalMovements } from "./credits.controller.js";

export const membershipCreditsCronRouter = Router();
membershipCreditsCronRouter.get("/membership-credits", runMembershipCredits);

export const creditsRouter = Router();
creditsRouter.get("/me", getOwnBalance);
creditsRouter.get("/me/movements", getOwnMovements);

export const establishmentCreditsRouter = Router();
establishmentCreditsRouter.get("/:id/credits", getPromotionalBalance);
establishmentCreditsRouter.get("/:id/credits/movements", getPromotionalMovements);

// Mounted after requireGeneralAdministrator in the administrative users router.
export const adminCreditsRouter = Router();
adminCreditsRouter.get("/:id/credits", getAdminBalance);
adminCreditsRouter.get("/:id/credits/movements", getAdminMovements);
// Express decodes identifiers before the controller can validate them.
adminCreditsRouter.use((error, _req, _res, next) => {
  if (error instanceof URIError && error.status === 400) {
    return next(new HttpError(400, "El identificador contiene una codificación de URL inválida.", {
      errors: [{ source: "path", field: "id", code: "invalid_format", detail: "El identificador no tiene un formato válido." }],
    }));
  }
  next(error);
});
