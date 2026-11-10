import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { runMembershipCredits, getOwnBalance, getAdminBalance, getAdminMovements, getOwnMovements, getPromotionalBalance, getPromotionalMovements, postCreditAdjustment, postPromotionalTransfer, getPromotionalRecipient } from "./credits.controller.js";
import { requireGeneralAdministrator, requireAssignedManager } from "../../middleware/authorization.js";

export const membershipCreditsCronRouter = Router();
membershipCreditsCronRouter.get("/membership-credits", runMembershipCredits);

export const creditsRouter = Router();
creditsRouter.get("/me", getOwnBalance);
creditsRouter.get("/me/movements", getOwnMovements);

export const establishmentCreditsRouter = Router();
establishmentCreditsRouter.get("/:id/credits", getPromotionalBalance);
establishmentCreditsRouter.get("/:id/credits/movements", getPromotionalMovements);
establishmentCreditsRouter.get("/:id/credits/recipients", requireAssignedManager, getPromotionalRecipient);
establishmentCreditsRouter.post("/:id/credits/transfers", requireAssignedManager, json({ strict: false }), postPromotionalTransfer);

// Mounted after requireGeneralAdministrator in the administrative users router.
export const adminCreditsRouter = Router();
adminCreditsRouter.get("/:id/credits", getAdminBalance);
adminCreditsRouter.get("/:id/credits/movements", getAdminMovements);
adminCreditsRouter.post("/:id/credits/increases", json({ strict: false }), postCreditAdjustment(true));
adminCreditsRouter.post("/:id/credits/decreases", json({ strict: false }), postCreditAdjustment(false));

export const adminEstablishmentCreditsRouter = Router();
adminEstablishmentCreditsRouter.use(requireGeneralAdministrator);
adminEstablishmentCreditsRouter.post("/:id/credits/increases", json({ strict: false }), postCreditAdjustment(true, true));
adminEstablishmentCreditsRouter.post("/:id/credits/decreases", json({ strict: false }), postCreditAdjustment(false, true));
// Express decodes identifiers before the controller can validate them.
for (const router of [adminCreditsRouter, adminEstablishmentCreditsRouter]) router.use((error, _req, _res, next) => {
  if (error instanceof URIError && error.status === 400) {
    return next(new HttpError(400, "El identificador contiene una codificación de URL inválida.", {
      errors: [{ source: "path", field: "id", code: "invalid_format", detail: "El identificador no tiene un formato válido." }],
    }));
  }
  next(error);
});
