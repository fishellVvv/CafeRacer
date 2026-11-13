import { Router } from "express";
import { requireGeneralAdministrator } from "../../middleware/authorization.js";
import { getAdminDashboard } from "./dashboards.controller.js";

export const adminDashboardRouter = Router();
adminDashboardRouter.get("/", requireGeneralAdministrator, getAdminDashboard);
