import { Router } from "express";
import { Readable } from "node:stream";
import { HttpError } from "../../http/http-error.js";
import { idSchema, validateId } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { findAccessibleImage } from "./gallery.repository.js";
import { privateBlobStorage } from "./blob-storage.js";

function contextQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?").slice(1).join("?"));
  if ([...params.keys()].some(key => !["resourceType", "resourceId"].includes(key)) ||
      params.getAll("resourceType").length !== 1 || params.getAll("resourceId").length !== 1 ||
      !["establishment", "route", "event", "ride", "merchandise"].includes(params.get("resourceType")) ||
      !idSchema.safeParse(params.get("resourceId")).success)
    throw new HttpError(400, "El contexto de la imagen no es válido.");
  return { type: params.get("resourceType"), id: params.get("resourceId") };
}

function waitForDrain(res) {
  return new Promise((resolve, reject) => {
    const cleanup = () => { res.off("drain", onDrain); res.off("close", onClose); res.off("error", onClose); };
    const onDrain = () => { cleanup(); resolve(); };
    const onClose = () => { cleanup(); reject(new Error("Image response closed")); };
    res.once("drain", onDrain); res.once("close", onClose); res.once("error", onClose);
    if (res.destroyed) onClose();
  });
}

export function imageContentRouter({ storage = privateBlobStorage() } = {}) {
  const router = Router();
  router.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  router.get("/:fileId/content", async (req, res) => {
    const fileId = validateId(req.params.fileId, "fileId"), context = contextQuery(req);
    const actor = req.session?.user ? await currentSessionUser(req.session.user) : null;
    const file = await findAccessibleImage(context.type, context.id, fileId, actor);
    if (!file) throw new HttpError(404, "No se ha encontrado la imagen solicitada.");
    if (res.destroyed) return;
    const controller = new AbortController();
    let stream;
    const onClose = () => { if (!res.writableFinished) { controller.abort(); stream?.destroy(); } };
    res.once("close", onClose);
    try {
      const source = await storage.read(file.fil_storage_locator, { signal: controller.signal });
      if (!source) throw new HttpError(404, "No se ha encontrado la imagen solicitada.");
      if (res.destroyed) { await source.cancel(); return; }
      stream = Readable.fromWeb(source);
      res.status(200).set({ "Content-Type": file.fil_mime_type, "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff" });
      for await (const chunk of stream) {
        if (res.destroyed) break;
        if (!res.write(chunk)) await waitForDrain(res);
      }
      if (!res.destroyed) res.end();
    } catch (error) {
      if (res.destroyed) return;
      if (res.headersSent) { res.destroy(); return; }
      if (error instanceof HttpError) throw error;
      throw new HttpError(503, "La imagen no está disponible temporalmente.");
    } finally {
      res.off("close", onClose);
      if (stream && !stream.destroyed) stream.destroy();
    }
  });
  router.use((error, req, _res, next) => {
    if (error instanceof URIError && error.status === 400 && !req.route)
      return next(new HttpError(400, "El identificador de la imagen no es válido."));
    next(error);
  });
  return router;
}
