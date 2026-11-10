import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

const adjustmentSchema = z.strictObject({
  amount: z.number().int().positive().max(2147483647), // PostgreSQL INTEGER, as in the materialized model.
  reasonType: z.enum(["correction", "promotion", "other"]),
  comment: z.string().refine(value => value.trim().length > 0),
});

export function validateCreditAdjustment(body) {
  const result = adjustmentSchema.safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos del ajuste no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "body", field: "/" + field.replaceAll("~", "~0").replaceAll("/", "~1"),
        code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? "/" + issue.path.join("/") : "", code: "invalid_value",
        detail: "El dato no respeta el tipo o formato requerido." }]),
  });
}
