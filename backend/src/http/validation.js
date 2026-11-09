import { z } from "zod";
import { HttpError } from "./http-error.js";

export function validateEmptyQuery(req) {
  const query = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  if (query.size) throw new HttpError(400, "Esta operación no admite parámetros de consulta.", {
    errors: [...new Set(query.keys())].map(field => ({ source: "query", field,
      code: "unknown_field", detail: "Parámetro de consulta no admitido." })),
  });
}

const maximumId = "9223372036854775807";
export const idSchema = z.string().superRefine((value, context) => {
  if (value.length === 0 || /\D/u.test(value) ||
    (value.length > 1 && value.startsWith("0"))) {
    context.addIssue({ code: "custom",
      message: "El identificador debe respetar el formato decimal positivo del contrato.",
      params: { publicCode: "invalid_format" } });
  } else if (value === "0" || value.length > maximumId.length ||
    (value.length === maximumId.length && value > maximumId)) {
    // Compare canonical decimal strings without losing BIGINT precision.
    context.addIssue({ code: "custom", message: `El identificador debe estar entre 1 y ${maximumId}.`,
      params: { publicCode: "out_of_range" } });
  }
});

export function validateId(id) {
  const result = idSchema.safeParse(id);
  if (!result.success) {
    throw new HttpError(400, "El identificador no es válido.", {
      errors: result.error.issues.map(issue => ({ source: "path", field: "id",
        code: issue.params?.publicCode ?? "invalid_format", detail: issue.message })),
    });
  }
  return result.data;
}
