import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { listConfirmedPeriods } from "../memberships/memberships.repository.js";
import { currentPeriod, membershipDate } from "../memberships/memberships.calculations.js";
import { privateBlobStorage } from "../files/blob-storage.js";
import { sendPrivateStream } from "../files/private-stream.js";
import { findDownloadableRouteGpx, findDownloadableRideGpx } from "./routes.repository.js";

export function routeGpxDownloadRouter({ storage = privateBlobStorage() } = {}) {
  const router = Router();
  async function download(req, res, type) {
    res.set("Cache-Control", "no-store");
    const id = validateId(req.params.id);
    validateStrictEmptyQuery(req);
    const actor = await currentSessionUser(req.session?.user);
    if (!actor) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    if (type === "ride" || actor.administrativeRole !== "general_administrator") {
      const now = new Date(), periods = await listConfirmedPeriods(actor.id, now);
      if (!currentPeriod(periods, membershipDate(now))) throw new HttpError(403, "Se requiere una membresía vigente para esta descarga.");
    }
    const file = await (type === "ride" ? findDownloadableRideGpx : findDownloadableRouteGpx)(id, actor);
    if (!file) throw new HttpError(404, "No se ha encontrado el GPX solicitado.");
    await sendPrivateStream(res, storage, file.fil_storage_locator, { mimeType: "application/gpx+xml",
      disposition: 'attachment; filename="ruta.gpx"', missingDetail: "No se ha encontrado el GPX solicitado.",
      unavailableDetail: "El GPX no está disponible temporalmente." });
  }
  router.get("/routes/:id/gpx", (req, res) => download(req, res, "route"));
  router.get("/organized-rides/:id/route/gpx", (req, res) => download(req, res, "ride"));
  router.use((error, req, _res, next) => {
    if (error instanceof URIError && error.status === 400 && !req.route) return next(new HttpError(400, "El identificador no es válido."));
    next(error);
  });
  return router;
}
