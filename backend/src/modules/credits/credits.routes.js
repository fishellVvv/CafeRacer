import { Router } from "express";
import { getOwnBalance } from "./credits.controller.js";

export const creditsRouter = Router();
creditsRouter.get("/me", getOwnBalance);
