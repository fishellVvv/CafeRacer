import { Router } from "express";
import { getOwnBalance, getOwnMovements, getPromotionalBalance } from "./credits.controller.js";

export const creditsRouter = Router();
creditsRouter.get("/me", getOwnBalance);
creditsRouter.get("/me/movements", getOwnMovements);

export const establishmentCreditsRouter = Router();
establishmentCreditsRouter.get("/:id/credits", getPromotionalBalance);
