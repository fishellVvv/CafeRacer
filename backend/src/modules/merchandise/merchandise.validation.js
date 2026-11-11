import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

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
