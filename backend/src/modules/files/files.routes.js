import { Router } from "express";
import { HttpError } from "../../http/http-error.js";
import { validateStrictEmptyQuery } from "../../http/validation.js";
import { currentSessionUser } from "../auth/auth.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";
import { parseUploadMultipart } from "./upload-multipart.js";
import { validateUploadedFile } from "./upload-validation.js";
import { privateBlobStorage } from "./blob-storage.js";
import { uploadFile } from "./upload.service.js";

export function filesRouter({ storage = privateBlobStorage(), proofSecret, sessionSecret } = {}) {
  const router = Router();
  router.post("/uploads", async (req, res) => {
    const actor = await currentSessionUser(req.session?.user);
    if (!actor) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    validateStrictEmptyQuery(req);
    const file = await validateUploadedFile(await parseUploadMultipart(req));
    try {
      const result = await uploadFile(actor, req.sessionID, file, { storage,
        proofSecret: proofSecret ?? process.env.FILE_ASSOCIATION_PROOF_SECRET,
        sessionSecret: sessionSecret ?? process.env.SESSION_SECRET });
      res.set("Cache-Control", "no-store").status(201).json(result);
    } catch (error) {
      if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
      throw error;
    }
  });
  return router;
}
