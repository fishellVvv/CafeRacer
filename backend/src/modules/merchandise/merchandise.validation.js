import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

export function validatePublishedProductImages(images) {
  const supported = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (images.filter(image => image.mpi_is_primary).length !== 1 || images.some(image =>
    image.fil_file_kind !== "image" || !supported.has(image.fil_mime_type) || BigInt(image.fil_size_bytes) <= 0n || BigInt(image.fil_size_bytes) > 4194304n))
    throw new HttpError(422, "El producto necesita una imagen principal válida y asociaciones compatibles.");
}

const schema = z.strictObject({
  search: z.string().trim().min(1).refine(value => !value.includes("\0")).optional(),
  category: z.enum(["clothing", "accessories", "complements", "other"]).optional(),
});

export function validateMerchandiseQuery(req) {
  const questionMark = req.originalUrl.indexOf("?");
  const params = new URLSearchParams(questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1));
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = schema.safeParse(query);
  if (result.success) return result.data;
  throw new HttpError(400, "Los parámetros del catálogo no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: issue.path[0], code: "invalid_value", detail: "Indica un único valor válido." }]),
  });
}

const adminText = z.string().refine(value => /\S/u.test(value) && !value.includes("\0"));
const decimalPrice = /^\d+\.\d{2}(?![\s\S])/u;
const price = z.string().refine(value => {
  if (!decimalPrice.test(value)) return false;
  const [whole, fraction] = value.split("."), significant = whole.replace(/^0+/u, "");
  return significant.length <= 10 && (significant.length > 0 || fraction !== "00");
});
const adminBody = z.strictObject({ name: adminText.nullable().optional(), description: adminText.nullable().optional(),
  category: z.enum(["clothing", "accessories", "complements", "other"]).nullable().optional(), priceEur: price.nullable().optional(),
  sizesDescription: adminText.nullable().optional(), coloursDescription: adminText.nullable().optional(), featuresDescription: adminText.nullable().optional() });
const adminQuery = z.strictObject({ publicationStatus: z.enum(["draft", "published", "withdrawn"]).optional() });

export function validateAdminMerchandiseQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  const query = Object.fromEntries([...new Set(params.keys())].map(key => { const values = params.getAll(key); return [key, values.length === 1 ? values[0] : values]; }));
  const result = adminQuery.safeParse(query);
  if (result.success) return result.data;
  throw new HttpError(400, "Los parámetros no son válidos.", { errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
    ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro no admitido." }))
    : [{ source: "query", field: issue.path[0], code: "invalid_value", detail: "Indica un único valor válido." }]) });
}

export function validateAdminMerchandiseBody(body) {
  const result = adminBody.safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos del producto no son válidos.", { errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
    ? issue.keys.map(key => ({ source: "body", field: `/${key}`, code: "unknown_field", detail: "Propiedad no admitida." }))
    : [{ source: "body", field: issue.path.length ? `/${issue.path.join("/")}` : "", code: "invalid_value", detail: "El dato no respeta el tipo o formato requerido." }]) });
}
