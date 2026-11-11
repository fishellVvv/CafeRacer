import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";
import { categories } from "../../merchandise/merchandise.js";

export const fields = ["name", "description", "category", "priceEur", "sizesDescription", "coloursDescription", "featuresDescription"];
export const labels = { name: "Nombre", description: "Descripción", category: "Categoría", priceEur: "Precio en euros", sizesDescription: "Tallas", coloursDescription: "Colores", featuresDescription: "Características" };
const text = value => typeof value === "string" && Boolean(value.trim()) && !value.includes("\0");
export const validPrice = value => typeof value === "string" && /^\d+\.\d{2}(?![\s\S])/u.test(value) && value.split(".")[0].replace(/^0+/u, "").length <= 10 && /[1-9]/u.test(value);
const exact = (value, keys) => isObject(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
function parse(item, id) {
  if (!exact(item, ["id", ...fields, "publicationStatus", "primaryImageFileId", "images"]) || !isIdentifier(item.id) || (id && item.id !== id) ||
    !["draft", "published", "withdrawn"].includes(item.publicationStatus) ||
    !["name", "description", "sizesDescription", "coloursDescription", "featuresDescription"].every(key => item[key] === null || text(item[key])) ||
    !(item.category === null || Object.hasOwn(categories, item.category)) || !(item.priceEur === null || validPrice(item.priceEur)) ||
    !(item.primaryImageFileId === null || isIdentifier(item.primaryImageFileId)) || !Array.isArray(item.images)) throw new AuthRequestError();
  let previous = -1; const ids = new Set(); let primary = null;
  for (const image of item.images) {
    if (!exact(image, ["fileId", "isPrimary", "sortOrder"]) || !isIdentifier(image.fileId) || ids.has(image.fileId) ||
      typeof image.isPrimary !== "boolean" || !Number.isInteger(image.sortOrder) || image.sortOrder <= previous || image.sortOrder > 2147483647 || (image.isPrimary && primary)) throw new AuthRequestError();
    ids.add(image.fileId); previous = image.sortOrder; if (image.isPrimary) primary = image.fileId;
  }
  if (primary !== item.primaryImageFileId || (item.publicationStatus === "published" && (!item.name || !item.description || !item.category || !item.priceEur || !primary))) throw new AuthRequestError();
  return item;
}
const policy = { meta: { private: true }, staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false };
export const key = actor => ["private", "admin-merchandise", actor];
const base = "/api/v1/admin/merchandise";
export const listOptions = (actor, filter) => ({ ...policy, queryKey: [...key(actor), "list", filter], queryFn: async ({ signal }) => {
  const { status, data } = await authJson(base + (filter ? `?publicationStatus=${filter}` : ""), { signal, headers: { Accept: "application/json" } });
  if (status !== 200 || !exact(data, ["items"]) || !Array.isArray(data.items)) throw new AuthRequestError();
  const seen = new Set(); return data.items.map(item => { const product = parse(item); if (seen.has(product.id)) throw new AuthRequestError(); seen.add(product.id); return product; });
} });
export const detailOptions = (actor, id) => ({ ...policy, enabled: Boolean(id), queryKey: [...key(actor), "detail", id], queryFn: async ({ signal }) => {
  const { status, data } = await authJson(`${base}/${id}`, { signal, headers: { Accept: "application/json" } });
  if (status !== 200) throw new AuthRequestError(); return parse(data, id);
} });
export async function writeProduct(id, data, action, csrf, signal) {
  const { status, data: result } = await authJson(base + (id ? `/${id}` : "") + (action ? `/${action}` : ""), { signal, method: id && !action ? "PATCH" : "POST",
    headers: { Accept: "application/json", "X-CSRF-Token": csrf, ...(!action ? { "Content-Type": "application/json" } : {}) }, ...(!action ? { body: JSON.stringify(data) } : {}) },
  { mutation: true, fieldMessages: Object.fromEntries(fields.map(field => [field, "Revisa este campo."])) });
  try { if (status !== (id ? 200 : 201)) throw new Error(); return parse(result, id); } catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}
