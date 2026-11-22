import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { idSchema, validateId } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { findAccessibleImage } from "./gallery.repository.js";
import { privateBlobStorage } from "./blob-storage.js";
import { sendPrivateStream } from "./private-stream.js";

function contextQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?").slice(1).join("?"));
  const variant = params.get("variant") ?? "large";
  if ([...params.keys()].some(key => !["resourceType", "resourceId", "variant"].includes(key)) ||
      params.getAll("resourceType").length !== 1 || params.getAll("resourceId").length !== 1 ||
      params.getAll("variant").length > 1 || !["large", "thumbnail"].includes(variant) ||
      !["establishment", "route", "event", "ride", "merchandise"].includes(params.get("resourceType")) ||
      !idSchema.safeParse(params.get("resourceId")).success)
    throw new HttpError(400, "El contexto de la imagen no es válido.");
  return { type: params.get("resourceType"), id: params.get("resourceId"), variant };
}

export function imageContentRouter({ storage = privateBlobStorage() } = {}) {
  const router = Router();
  router.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  router.get("/:fileId/content", async (req, res) => {
    const fileId = validateId(req.params.fileId, "fileId"), context = contextQuery(req);
    const actor = req.session?.user ? await currentSessionUser(req.session.user) : null;
    const file = await findAccessibleImage(context.type, context.id, fileId, actor);
    if (!file) throw new HttpError(404, "No se ha encontrado la imagen solicitada.");
    const thumbnail = context.variant === "thumbnail" ? file.fil_thumbnail_storage_locator : null;
    await sendPrivateStream(res, storage, thumbnail ?? file.fil_storage_locator, {
      mimeType: thumbnail ? "image/webp" : file.fil_mime_type, disposition: "inline",
      missingDetail: "No se ha encontrado la imagen solicitada.", unavailableDetail: "La imagen no está disponible temporalmente." });
  });
  router.use((error, req, _res, next) => {
    if (error instanceof URIError && error.status === 400 && !req.route)
      return next(new HttpError(400, "El identificador de la imagen no es válido."));
    next(error);
  });
  return router;
}
