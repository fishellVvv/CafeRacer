import { AuthRequestError, isIdentifier, isObject } from "./auth/auth.js";

export function parseImageGallery(data) {
  if (!isObject(data) || Object.keys(data).length !== 1 || !Array.isArray(data.items)) throw new AuthRequestError();
  const seen = new Set(); let previous = -1, primary = 0;
  for (const image of data.items) {
    if (!isObject(image) || Object.keys(image).sort().join(",") !== "fileId,isPrimary,sortOrder" ||
      !isIdentifier(image.fileId) || seen.has(image.fileId) || typeof image.isPrimary !== "boolean" ||
      !Number.isInteger(image.sortOrder) || image.sortOrder <= previous || image.sortOrder > 2147483647) throw new AuthRequestError();
    seen.add(image.fileId); previous = image.sortOrder; if (image.isPrimary) primary++;
  }
  if (primary > 1) throw new AuthRequestError();
  return data.items;
}

export function imageContentUrl(fileId, resourceType, resourceId, variant = "large") {
  const query = new URLSearchParams({ resourceType, resourceId });
  if (variant !== "large") query.set("variant", variant);
  return `/api/v1/images/${fileId}/content?${query}`;
}
