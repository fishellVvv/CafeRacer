import { Router, json } from "express";
import { createUser, getOwnProfile, patchOwnProfile } from "./users.controller.js";

export const usersRouter = Router();
// Valid JSON scalars/arrays fail Zod with 422; malformed JSON remains 400.
usersRouter.post("/", json({ strict: false }), createUser);
usersRouter.get("/me", getOwnProfile);
usersRouter.patch("/me", json({ strict: false }), patchOwnProfile);
