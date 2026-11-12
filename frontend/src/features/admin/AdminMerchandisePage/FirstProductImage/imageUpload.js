import { authJson, AuthRequestError, isObject } from "../../../auth/auth.js";

const exact = (value, keys) => isObject(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

export async function associateImage(productId, upload, csrf, signal) {
  const { status, data } = await authJson(`/api/v1/admin/merchandise/${productId}/images`, {
    method: "PUT", signal, headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: JSON.stringify({ images: [{ fileId: upload.fileId, isPrimary: true, sortOrder: 0, associationProof: upload.associationProof }] }),
  }, { mutation: true });
  if (status !== 200 || !exact(data, ["items"]) || !Array.isArray(data.items) || data.items.length !== 1 ||
    !exact(data.items[0], ["fileId", "isPrimary", "sortOrder"]) || data.items[0].fileId !== upload.fileId ||
    data.items[0].isPrimary !== true || data.items[0].sortOrder !== 0) throw new AuthRequestError(undefined, { uncertain: true });
}
