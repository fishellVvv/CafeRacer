import { authJson, AuthRequestError } from "../../features/auth/auth.js";
import { parseImageGallery } from "../../features/imageGalleries.js";
import { detailOptions, key as productKey } from "../../features/admin/AdminMerchandisePage/adminMerchandise.js";

const collections = { establishment: "establishments", route: "routes", event: "events", ride: "organized-rides", merchandise: "admin/merchandise" };
const base = (type, id) => `/api/v1/${collections[type]}/${id}/images`;
export const galleryKey = (type, actorId, id) => type === "merchandise" ? detailOptions(actorId, id).queryKey : ["private", `${type}-gallery`, actorId, id];
export const galleryInvalidationKeys = (type, actorId) => type === "merchandise" ? [["merchandise"], [...productKey(actorId), "list"]]
  : [[type === "route" ? "routes" : type === "establishment" ? "establishments" : "activities"]];
export const galleryOptions = (type, actorId, id) => type === "merchandise" ? { ...detailOptions(actorId, id), refetchOnMount: false } : ({ queryKey: galleryKey(type, actorId, id), meta: { private: true },
  staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: ({ signal }) => readGallery(type, id, signal) });
export async function readGallery(type, id, signal) {
  const { status, data } = await authJson(base(type, id), { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200) throw new AuthRequestError();
  return parseImageGallery(data);
}
export async function saveGallery(type, id, images, csrf, signal) {
  const { status, data } = await authJson(base(type, id), { method: "PUT", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrf }, body: JSON.stringify({ images }) }, { mutation: true });
  signal.throwIfAborted();
  try { if (status !== 200) throw new Error(); return parseImageGallery(data); }
  catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}
export const sameGallery = (left, right) => left.length === right.length && left.every((image, index) =>
  image.fileId === right[index].fileId && image.isPrimary === right[index].isPrimary && image.sortOrder === right[index].sortOrder);

export function changeGallery(items, action, fileId, upload, primaryOnUpload = false) {
  if (action === "upload") {
    let position = (items.at(-1)?.sortOrder ?? -1) + 1;
    if (position > 2147483647) {
      const used = new Set(items.map(image => image.sortOrder)); position = 0;
      while (used.has(position)) position++;
    }
    return [...items, { ...upload, isPrimary: primaryOnUpload, sortOrder: position }].sort((left, right) => left.sortOrder - right.sortOrder);
  }
  if (action === "remove") return items.filter(image => image.fileId !== fileId);
  const index = items.findIndex(image => image.fileId === fileId);
  if (action === "primary") return items.map(image => ({ ...image, isPrimary: image.fileId === fileId && !items[index].isPrimary }));
  const next = items.map(image => ({ ...image })), other = index + (action === "before" ? -1 : 1);
  [next[index].sortOrder, next[other].sortOrder] = [next[other].sortOrder, next[index].sortOrder];
  return next.sort((left, right) => left.sortOrder - right.sortOrder);
}
