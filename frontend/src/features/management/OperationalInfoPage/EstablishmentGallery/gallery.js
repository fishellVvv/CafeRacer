import { authJson, AuthRequestError, isIdentifier, isObject } from "../../../auth/auth.js";

export const galleryKey = (actorId, id) => ["private", "establishment-gallery", actorId, id];
function parse(data) {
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
export const galleryOptions = (actorId, id) => ({ queryKey: galleryKey(actorId, id), meta: { private: true },
  staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: ({ signal }) => readGallery(id, signal) });
export async function readGallery(id, signal) {
  const { status, data } = await authJson(`/api/v1/establishments/${id}/images`, { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200) throw new AuthRequestError();
  return parse(data);
}
export async function saveGallery(id, images, csrf, signal) {
  const { status, data } = await authJson(`/api/v1/establishments/${id}/images`, { method: "PUT", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrf }, body: JSON.stringify({ images }) }, { mutation: true });
  signal.throwIfAborted();
  try { if (status !== 200) throw new Error(); return parse(data); }
  catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}
export const sameGallery = (left, right) => left.length === right.length && left.every((image, index) =>
  image.fileId === right[index].fileId && image.isPrimary === right[index].isPrimary && image.sortOrder === right[index].sortOrder);

export function changeGallery(items, action, fileId, upload) {
  if (action === "upload") {
    let position = (items.at(-1)?.sortOrder ?? -1) + 1;
    if (position > 2147483647) {
      const used = new Set(items.map(image => image.sortOrder)); position = 0;
      while (used.has(position)) position++;
    }
    return [...items, { ...upload, isPrimary: false, sortOrder: position }].sort((left, right) => left.sortOrder - right.sortOrder);
  }
  if (action === "remove") return items.filter(image => image.fileId !== fileId);
  const index = items.findIndex(image => image.fileId === fileId);
  if (action === "primary") return items.map(image => ({ ...image, isPrimary: image.fileId === fileId && !items[index].isPrimary }));
  const next = items.map(image => ({ ...image })), other = index + (action === "before" ? -1 : 1);
  [next[index].sortOrder, next[other].sortOrder] = [next[other].sortOrder, next[index].sortOrder];
  return next.sort((left, right) => left.sortOrder - right.sortOrder);
}
