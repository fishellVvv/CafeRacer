import { Router, json } from "express";
import { getAvailability, getManagement, saveBlock } from "./parking.controller.js";

export const parkingRouter = Router();
parkingRouter.get("/:establishmentId/parking-availability", getAvailability);
parkingRouter.get("/:establishmentId/parking-blocks", getManagement);
parkingRouter.get("/:establishmentId/parking-blocks/:blockId", getManagement);
parkingRouter.post("/:establishmentId/parking-blocks", json({ strict: false }), saveBlock);
parkingRouter.patch("/:establishmentId/parking-blocks/:blockId", json({ strict: false }), saveBlock);
