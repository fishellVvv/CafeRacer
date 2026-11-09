import { Router } from "express";
import { listMembershipPlans, getOwnMembershipQuote, getOwnMembership } from "./memberships.controller.js";

export const membershipPlansRouter = Router();
membershipPlansRouter.get("/", listMembershipPlans);

export const membershipsRouter = Router();
membershipsRouter.get("/me", getOwnMembership);
membershipsRouter.get("/me/quote", getOwnMembershipQuote);
