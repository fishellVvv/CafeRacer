import { Router, json } from "express";
import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { idSchema, validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";
import { replaceRouteGpx } from "./route-gpx.service.js";

const bodySchema = z.strictObject({ fileId: idSchema });

export function routeGpxRouter({ proofSecret } = {}) {
  const router = Router();
  router.put("/:id/gpx", json({ strict: false }), async (req, res) => {
    const actor = await currentSessionUser(req.session?.user);
    if (!actor) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    const id = validateId(req.params.id);
    validateStrictEmptyQuery(req);
    if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, "El archivo indicado no es válido.");
    const headers = req.rawHeaders.filter((_, index) => index % 2 === 0 && req.rawHeaders[index].toLowerCase() === "x-association-proof");
    const proof = req.get("X-Association-Proof");
    if (headers.length > 1 || (proof !== undefined && (proof.length > 2048 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u.test(proof))))
      throw new HttpError(422, "El comprobante no es válido.");
    try {
      const result = await replaceRouteGpx(actor, req.sessionID, id, parsed.data.fileId, proof,
        proofSecret ?? process.env.FILE_ASSOCIATION_PROOF_SECRET);
      res.set("Cache-Control", "no-store").json(result);
    } catch (error) {
      if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
      throw error;
    }
  });
  router.use((error, req, _res, next) => {
    if (error instanceof URIError && error.status === 400 && !req.route)
      return next(new HttpError(400, "El identificador de la ruta no es válido."));
    next(error);
  });
  return router;
}
