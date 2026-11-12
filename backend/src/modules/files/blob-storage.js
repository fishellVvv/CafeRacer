import { put } from "@vercel/blob";
import { HttpError } from "../../http/http-error.js";

// Explicit environment-specific credentials prevent an accidental production fallback.
export function privateBlobStorage(env = process.env) {
  return {
    async upload(pathname, bytes, mimeType) {
      const token = env.VERCEL_ENV === "production" ? env.BLOB_READ_WRITE_TOKEN
        : env.VERCEL_ENV === "preview" ? env.CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN
          : env.CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN;
      if (!token || typeof token !== "string") throw new HttpError(503, "El almacenamiento no está disponible temporalmente.");
      const result = await put(pathname, bytes, { access: "private", token, contentType: mimeType,
        addRandomSuffix: false, allowOverwrite: false });
      if (result.pathname !== pathname) throw new Error("Unexpected blob pathname");
      return pathname;
    },
  };
}
