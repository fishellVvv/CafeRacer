import { Router, json } from "express";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";
import { readEventGallery } from "./gallery.repository.js";
import { validateGallery } from "./gallery.validation.js";
import { replaceEventGallery } from "./event-gallery.service.js";

export function eventGalleryRouter({ proofSecret } = {}) {
  const router = Router();
  router.get("/:id/images", async (req, res) => {
    const id = validateId(req.params.id);
    validateStrictEmptyQuery(req);
    const actor = req.session?.user ? await currentSessionUser(req.session.user) : null;
    const gallery = await readEventGallery(id, actor);
    if (!gallery) throw new HttpError(404, "No se ha encontrado el evento solicitado.");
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
      const result = await replaceEventGallery(actor, req.sessionID, id, images, proofSecret ?? process.env.FILE_ASSOCIATION_PROOF_SECRET);
      res.set("Cache-Control", "no-store").json(result);
    } catch (error) {
      if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
      throw error;
    }
  });
  return router;
}
