import { authJson, AuthRequestError, isIdentifier, isObject } from "./auth/auth.js";

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxImageBytes = 4 * 1024 * 1024;
const maxProcessedImageBytes = 4 * 1024 * 1024;
export const maxGpxBytes = 4 * 1024 * 1024;
export const gpxTypes = ["application/gpx+xml", "application/xml", "text/xml"];

export const uploadImage = (targetType, targetId, file, csrf, signal) => uploadFile("image", targetType, targetId, file, csrf, signal);
export const uploadGpx = (routeId, file, csrf, signal) => uploadFile("gpx", "route", routeId, file, csrf, signal);

async function uploadFile(kind, targetType, targetId, file, csrf, signal) {
  const body = new FormData();
  body.set("file", file); body.set("kind", kind); body.set("targetType", targetType); body.set("targetId", targetId);
  const { status, data } = await authJson("/api/v1/files/uploads", {
    method: "POST", signal, body, headers: { Accept: "application/json", "X-CSRF-Token": csrf },
  }, { mutation: true });
  signal.throwIfAborted();
  const fields = ["fileId", "kind", "originalName", "mimeType", "sizeBytes", "width", "height", "associationProof"];
  const isImage = kind === "image";
  const maxStoredBytes = isImage ? maxProcessedImageBytes : maxGpxBytes;
  if (status !== 201 || !isObject(data) || Object.keys(data).length !== fields.length || !fields.every(key => Object.hasOwn(data, key)) ||
    !isIdentifier(data.fileId) || data.kind !== kind || data.mimeType !== (isImage ? "image/webp" : "application/gpx+xml") ||
    typeof data.originalName !== "string" || !data.originalName.trim() || !isIdentifier(data.sizeBytes) || BigInt(data.sizeBytes) > BigInt(maxStoredBytes) ||
    (isImage ? ![data.width, data.height].every(size => Number.isInteger(size) && size > 0 && size <= 1920) : data.width !== null || data.height !== null) ||
    typeof data.associationProof !== "string" || !data.associationProof.trim() || data.associationProof.length > 2048) throw new AuthRequestError(undefined, { uncertain: true });
  return { fileId: data.fileId, associationProof: data.associationProof };
}
