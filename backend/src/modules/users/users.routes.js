import { Router, json } from "express";
import { createUser } from "./users.controller.js";

export const usersRouter = Router();
// Valid JSON scalars/arrays fail Zod with 422; malformed JSON remains 400.
usersRouter.post("/", json({ strict: false }), createUser);
