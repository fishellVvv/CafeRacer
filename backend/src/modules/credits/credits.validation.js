import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { idSchema } from "../../http/validation.js";
import { emailSchema } from "../../security/credentials.validation.js";

const adjustmentSchema = z.strictObject({
  amount: z.number().int().positive().max(2147483647), // PostgreSQL INTEGER, as in the materialized model.
  reasonType: z.enum(["correction", "promotion", "other"]),
  comment: z.string().refine(value => value.trim().length > 0),
});
const transferSchema = z.strictObject({
  transferOperationId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu).transform(value => value.toLowerCase()),
  recipientId: idSchema,
  amount: adjustmentSchema.shape.amount,
  concept: z.string().refine(value => value.trim().length > 0 && !value.includes("\0")),
});
const recipientQuerySchema = z.strictObject({ email: emailSchema });

export function validateRecipientQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = recipientQuerySchema.safeParse(query);
  if (result.success) return result.data.email;
  throw new HttpError(400, "Se requiere únicamente un correo electrónico válido.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: "email", code: "invalid_value", detail: "Debe indicar un único correo electrónico completo." }]),
  });
}

export function validatePromotionalTransfer(body) {
  return validateCreditBody(body, transferSchema);
}

export function validateCreditAdjustment(body) {
  return validateCreditBody(body, adjustmentSchema);
}

function validateCreditBody(body, schema) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos de la operación de créditos no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "body", field: "/" + field.replaceAll("~", "~0").replaceAll("/", "~1"),
        code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? "/" + issue.path.join("/") : "", code: "invalid_value",
        detail: "El dato no respeta el tipo o formato requerido." }]),
  });
}
