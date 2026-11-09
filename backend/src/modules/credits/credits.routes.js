import { Router } from "express";
import { getOwnBalance, getOwnMovements } from "./credits.controller.js";

export const creditsRouter = Router();
creditsRouter.get("/me", getOwnBalance);
creditsRouter.get("/me/movements", getOwnMovements);
