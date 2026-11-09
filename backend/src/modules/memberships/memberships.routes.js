import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { requireGeneralAdministrator } from "../../middleware/authorization.js";
import { listMembershipPlans, listAdminMembershipRequests, getOwnMembershipQuote, getOwnMembership, postMembershipRequest, patchMembershipRequest } from "./memberships.controller.js";
import { confirmAdminMembershipRequest } from "./memberships.controller.js";

export const membershipPlansRouter = Router();
membershipPlansRouter.get("/", listMembershipPlans);

export const adminMembershipRequestsRouter = Router();
adminMembershipRequestsRouter.use(requireGeneralAdministrator);
adminMembershipRequestsRouter.get("/", listAdminMembershipRequests);
adminMembershipRequestsRouter.post("/:id/confirm", json({ strict: false }), confirmAdminMembershipRequest);

export const membershipsRouter = Router();
membershipsRouter.get("/me", getOwnMembership);
membershipsRouter.get("/me/quote", getOwnMembershipQuote);

export const membershipRequestsRouter = Router();
membershipRequestsRouter.post("/", json({ strict: false }), postMembershipRequest);
membershipRequestsRouter.patch("/:id", json({ strict: false }), patchMembershipRequest);
for (const router of [membershipRequestsRouter, adminMembershipRequestsRouter]) router.use((error, req, _res, next) => {
  if (error instanceof URIError && error.status === 400 && !req.route) {
    return next(new HttpError(400, "El identificador contiene una codificación de URL inválida.", {
      errors: [{ source: "path", field: "id", code: "invalid_format", detail: "El identificador no tiene un formato válido." }],
    }));
  }
  next(error);
});
