import { authJson, AuthRequestError, isIdentifier, isObject } from "./auth/auth.js";

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxImageBytes = 4 * 1024 * 1024;

export async function uploadImage(targetType, targetId, file, csrf, signal) {
  const body = new FormData();
  body.set("file", file); body.set("kind", "image"); body.set("targetType", targetType); body.set("targetId", targetId);
  const { status, data } = await authJson("/api/v1/files/uploads", {
    method: "POST", signal, body, headers: { Accept: "application/json", "X-CSRF-Token": csrf },
  }, { mutation: true });
  signal.throwIfAborted();
  const fields = ["fileId", "kind", "originalName", "mimeType", "sizeBytes", "width", "height", "associationProof"];
  if (status !== 201 || !isObject(data) || Object.keys(data).length !== fields.length || !fields.every(key => Object.hasOwn(data, key)) ||
    !isIdentifier(data.fileId) || data.kind !== "image" || !imageTypes.includes(data.mimeType) ||
    typeof data.originalName !== "string" || !data.originalName.trim() || !isIdentifier(data.sizeBytes) || BigInt(data.sizeBytes) > BigInt(maxImageBytes) ||
    !Number.isInteger(data.width) || data.width <= 0 || !Number.isInteger(data.height) || data.height <= 0 ||
    typeof data.associationProof !== "string" || !data.associationProof.trim() || data.associationProof.length > 2048) throw new AuthRequestError(undefined, { uncertain: true });
  return { fileId: data.fileId, associationProof: data.associationProof };
}
