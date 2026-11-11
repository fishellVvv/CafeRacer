import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

const confirmationBody = z.strictObject({});

export function validateConfirmationBody(body) {
  if (body === undefined) return;
  const result = confirmationBody.safeParse(body);
  if (result.success) return;
  throw new HttpError(422, "La confirmación no admite datos de negocio.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "body", field: "/" + field.replaceAll("~", "~0").replaceAll("/", "~1"),
        code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: "", code: "invalid_type", detail: "Solo se admite un objeto JSON vacío o una petición sin cuerpo." }]),
  });
}

export function validateAdministrativeCancellation(body) {
  if (body === undefined) return { reason: null };
  const result = z.strictObject({ reason: z.string().trim().min(1).refine(value => !value.includes("\0")).optional() }).safeParse(body);
  if (!result.success) throw new HttpError(422, "El motivo de cancelación no es válido.");
  return { reason: result.data.reason ?? null };
}
