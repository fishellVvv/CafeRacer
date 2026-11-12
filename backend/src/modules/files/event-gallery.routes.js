import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";
import { readEventGallery, readRideGallery, readEstablishmentGallery, readRouteGallery } from "./gallery.repository.js";
import { validateGallery } from "./gallery.validation.js";
import { replaceEventGallery } from "./event-gallery.service.js";
import { replaceRideGallery } from "./ride-gallery.service.js";
import { replaceEstablishmentGallery } from "./establishment-gallery.service.js";
import { replaceRouteGallery } from "./route-gallery.service.js";
import { replaceMerchandiseGallery } from "./merchandise-gallery.service.js";

function galleryRouter({ proofSecret, readGallery, replaceGallery, resourceName }) {
  const router = Router();
  if (readGallery) router.get("/:id/images", async (req, res) => {
    const id = validateId(req.params.id);
    validateStrictEmptyQuery(req);
    const actor = req.session?.user ? await currentSessionUser(req.session.user) : null;
    const gallery = await readGallery(id, actor);
    if (!gallery) throw new HttpError(404, `No se ha encontrado ${resourceName}.`);
    res.set("Cache-Control", "no-store").json(gallery);
  });
  router.put("/:id/images", json({ strict: false }), async (req, res) => {
    const actor = await currentSessionUser(req.session?.user);
    if (!actor) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    const id = validateId(req.params.id);
    validateStrictEmptyQuery(req);
    if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
    const images = validateGallery(req.body);
    try {
      const result = await replaceGallery(actor, req.sessionID, id, images, proofSecret ?? process.env.FILE_ASSOCIATION_PROOF_SECRET);
      res.set("Cache-Control", "no-store").json(result);
    } catch (error) {
      if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
      throw error;
    }
  });
  return router;
}

export const eventGalleryRouter = ({ proofSecret } = {}) => galleryRouter({ proofSecret, readGallery: readEventGallery,
  replaceGallery: replaceEventGallery, resourceName: "el evento solicitado" });
export const rideGalleryRouter = ({ proofSecret } = {}) => galleryRouter({ proofSecret, readGallery: readRideGallery,
  replaceGallery: replaceRideGallery, resourceName: "la salida solicitada" });
export const establishmentGalleryRouter = ({ proofSecret } = {}) => galleryRouter({ proofSecret, readGallery: readEstablishmentGallery,
  replaceGallery: replaceEstablishmentGallery, resourceName: "el establecimiento solicitado" });
export const routeGalleryRouter = ({ proofSecret } = {}) => galleryRouter({ proofSecret, readGallery: readRouteGallery,
  replaceGallery: replaceRouteGallery, resourceName: "la ruta solicitada" });
export const merchandiseGalleryRouter = ({ proofSecret } = {}) => galleryRouter({ proofSecret,
  replaceGallery: replaceMerchandiseGallery });
