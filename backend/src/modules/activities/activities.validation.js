import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

const schema = z.strictObject({ type: z.enum(["all", "events", "rides"]).default("all") });

export function validateActivitiesQuery(req) {
  const questionMark = req.originalUrl.indexOf("?");
  const params = new URLSearchParams(questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1));
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = schema.safeParse(query);
  if (result.success) return result.data.type;
  throw new HttpError(400, "Los parámetros de la agenda no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: "type", code: "invalid_value", detail: "Indica un único tipo válido: all, events o rides." }]),
  });
}
