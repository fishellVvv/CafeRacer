import { Router } from "express";
import { listEstablishments } from "./list-establishments.controller.js";

export const establishmentsRouter = Router();

establishmentsRouter.get("/", listEstablishments);
