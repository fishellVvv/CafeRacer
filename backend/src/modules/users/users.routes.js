import { Router, json } from "express";
import { createUser, getOwnProfile, patchOwnProfile, changeOwnEmail, changeOwnPassword, listAdminUsers, getAdminUser, patchAdministration, activateAdminUser, deactivateAdminUser } from "./users.controller.js";
import { requireGeneralAdministrator } from "../../middleware/authorization.js";
import { adminCreditsRouter } from "../credits/credits.routes.js";

export const usersRouter = Router();
// Valid JSON scalars/arrays fail Zod with 422; malformed JSON remains 400.
usersRouter.post("/", json({ strict: false }), createUser);
usersRouter.get("/me", getOwnProfile);
usersRouter.patch("/me", json({ strict: false }), patchOwnProfile);
usersRouter.post("/me/email-change", json({ strict: false }), changeOwnEmail);
usersRouter.post("/me/password-change", json({ strict: false }), changeOwnPassword);

export const adminUsersRouter = Router();
adminUsersRouter.use(requireGeneralAdministrator);
adminUsersRouter.use(adminCreditsRouter);
adminUsersRouter.get("/", listAdminUsers);
adminUsersRouter.get("/:id", getAdminUser);
adminUsersRouter.patch("/:id/administration", json({ strict: false }), patchAdministration);
adminUsersRouter.post("/:id/activate", json({ strict: false }), activateAdminUser);
adminUsersRouter.post("/:id/deactivate", json({ strict: false }), deactivateAdminUser);
