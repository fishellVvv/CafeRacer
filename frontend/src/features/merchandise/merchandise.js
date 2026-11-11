import { isIdentifier, isObject } from "../auth/auth.js";

export const categories = { clothing: "Ropa", accessories: "Accesorios", complements: "Complementos", other: "Otros" };
const text = value => typeof value === "string" && value.trim() !== "";
const optionalText = value => value === null || text(value);
const price = value => typeof value === "string" && /^(?:0|[1-9][0-9]{0,9})\.[0-9]{2}$/u.test(value) && /[1-9]/u.test(value);
const summary = item => isObject(item) && isIdentifier(item.id) && text(item.name) &&
  Object.hasOwn(categories, item.category) && price(item.priceEur) && isIdentifier(item.primaryImageFileId);
const cleanSummary = ({ id, name, category, priceEur, primaryImageFileId }) =>
  ({ id, name, category, priceEur, primaryImageFileId });
const invalid = () => { throw new Error("Respuesta de la API no válida."); };

async function readJson(url, signal) {
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal });
  if (!response.ok) {
    const error = new Error("No se ha podido cargar el producto.");
    error.status = response.status;
    throw error;
  }
  if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") invalid();
  return response.json();
}

export async function getMerchandise(search, category, { signal }) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  const query = params.toString();
  const data = await readJson("/api/v1/merchandise" + (query ? `?${query}` : ""), signal), seen = new Set();
  if (!isObject(data) || !Array.isArray(data.items) || !data.items.every(item => {
    if (!summary(item) || seen.has(item.id)) return false;
    seen.add(item.id); return true;
  })) invalid();
  return { items: data.items.map(cleanSummary) };
}

export async function getProduct(id, { signal }) {
  if (typeof id !== "string") invalid();
  const data = await readJson(`/api/v1/merchandise/${encodeURIComponent(id)}`, signal);
  if (!summary(data) || data.id !== id || !text(data.description) ||
    !optionalText(data.sizesDescription) || !optionalText(data.coloursDescription) ||
    !optionalText(data.featuresDescription) || !Array.isArray(data.images)) invalid();
  const seen = new Set();
  let previous = -1, primary = 0;
  if (!data.images.every(image => {
    if (!isObject(image) || !isIdentifier(image.fileId) || seen.has(image.fileId) ||
      typeof image.isPrimary !== "boolean" || !Number.isInteger(image.sortOrder) ||
      image.sortOrder <= previous || image.sortOrder > 2147483647) return false;
    seen.add(image.fileId); previous = image.sortOrder;
    if (image.isPrimary) { primary++; if (image.fileId !== data.primaryImageFileId) return false; }
    return true;
  }) || primary !== 1) invalid();
  return { ...cleanSummary(data), description: data.description, sizesDescription: data.sizesDescription,
    coloursDescription: data.coloursDescription, featuresDescription: data.featuresDescription,
    images: data.images.map(({ fileId, isPrimary, sortOrder }) => ({ fileId, isPrimary, sortOrder })) };
}

export const formatPrice = value => value.replace(".", ",") + " €";
