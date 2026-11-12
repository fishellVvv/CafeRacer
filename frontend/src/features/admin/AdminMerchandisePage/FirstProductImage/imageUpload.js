import { authJson, AuthRequestError, isIdentifier, isObject } from "../../../auth/auth.js";

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxImageBytes = 4 * 1024 * 1024;
const exact = (value, keys) => isObject(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

export async function uploadImage(productId, file, csrf, signal) {
  const body = new FormData();
  body.set("file", file); body.set("kind", "image"); body.set("targetType", "merchandise"); body.set("targetId", productId);
  const { status, data } = await authJson("/api/v1/files/uploads", {
    method: "POST", signal, body, headers: { Accept: "application/json", "X-CSRF-Token": csrf },
  }, { mutation: true });
  if (status !== 201 || !exact(data, ["fileId", "kind", "originalName", "mimeType", "sizeBytes", "width", "height", "associationProof"]) ||
    !isIdentifier(data.fileId) || data.kind !== "image" || !imageTypes.includes(data.mimeType) ||
    typeof data.originalName !== "string" || !data.originalName.trim() || !isIdentifier(data.sizeBytes) || BigInt(data.sizeBytes) > BigInt(maxImageBytes) ||
    !Number.isInteger(data.width) || data.width <= 0 || !Number.isInteger(data.height) || data.height <= 0 ||
    typeof data.associationProof !== "string" || !data.associationProof.trim()) throw new AuthRequestError(undefined, { uncertain: true });
  return { fileId: data.fileId, associationProof: data.associationProof };
}

export async function associateImage(productId, upload, csrf, signal) {
  const { status, data } = await authJson(`/api/v1/admin/merchandise/${productId}/images`, {
    method: "PUT", signal, headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: JSON.stringify({ images: [{ fileId: upload.fileId, isPrimary: true, sortOrder: 0, associationProof: upload.associationProof }] }),
  }, { mutation: true });
  if (status !== 200 || !exact(data, ["items"]) || !Array.isArray(data.items) || data.items.length !== 1 ||
    !exact(data.items[0], ["fileId", "isPrimary", "sortOrder"]) || data.items[0].fileId !== upload.fileId ||
    data.items[0].isPrimary !== true || data.items[0].sortOrder !== 0) throw new AuthRequestError(undefined, { uncertain: true });
}
