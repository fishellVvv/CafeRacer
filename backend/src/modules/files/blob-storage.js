import { del, get, head, list, put } from "@vercel/blob";
import { HttpError } from "../../http/http-error.js";

// Explicit environment-specific credentials prevent an accidental production fallback.
export function privateBlobStorage(env = process.env) {
  function tokenForEnvironment() {
    const token = env.VERCEL_ENV === "production" ? env.BLOB_READ_WRITE_TOKEN
      : env.VERCEL_ENV === "preview" ? env.CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN
        : env.CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN;
    if (!token || typeof token !== "string") throw new HttpError(503, "El almacenamiento no está disponible temporalmente.");
    return token;
  }
  return {
    async metadata(pathname) {
      const { pathname: actualPath, uploadedAt, etag, url } = await head(pathname, { token: tokenForEnvironment() });
      return { pathname: actualPath, uploadedAt, etag, url };
    },
    async listObjects(limit) {
      const { blobs, hasMore } = await list({ token: tokenForEnvironment(), prefix: "uploads/", limit, mode: "expanded" });
      return { items: blobs.map(({ pathname, uploadedAt, etag, url }) => ({ pathname, uploadedAt, etag, url })), hasMore };
    },
    async remove(pathname, etag) {
      if (typeof etag !== "string" || etag === "*" || !/^[\x21-\x7e]{1,512}$/u.test(etag)) throw new Error("Invalid blob ETag");
      await del(pathname, { token: tokenForEnvironment(), ifMatch: etag });
    },
    async upload(pathname, bytes, mimeType) {
      const token = tokenForEnvironment();
      const result = await put(pathname, bytes, { access: "private", token, contentType: mimeType,
        addRandomSuffix: false, allowOverwrite: false });
      if (result.pathname !== pathname) throw new Error("Unexpected blob pathname");
      return pathname;
    },
    async read(pathname, { signal } = {}) {
      const result = await get(pathname, { access: "private", token: tokenForEnvironment(), abortSignal: signal });
      if (!result) return null;
      if (result.statusCode !== 200 || !result.stream) throw new Error("Unexpected private blob response");
      return result.stream;
    },
  };
}
