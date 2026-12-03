import { z } from "zod";
import { HttpError } from "./http-error.js";

const positiveInteger = z.string().regex(/^\d+$/u).transform(Number)
  .refine(value => Number.isSafeInteger(value) && value > 0);
const emptyQuerySchema = z.strictObject({});

export function validateStrictEmptyQuery(req) {
  const questionMark = req.originalUrl.indexOf("?");
  const query = Object.fromEntries(new URLSearchParams(
    questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1),
  ));
  if (!emptyQuerySchema.safeParse(query).success) {
    throw new HttpError(400, "Esta consulta no admite parámetros.", {
      errors: Object.keys(query).map(field => ({ source: "query", field,
        code: "unknown_field", detail: "Parámetro de consulta no admitido." })),
    });
  }
}
export const paginationSchema = z.strictObject({
  page: positiveInteger.optional().default(1),
  pageSize: positiveInteger.refine(value => value <= 100).optional().default(20),
});

export function validatePaginationQuery(req, schema = paginationSchema) {
  const questionMark = req.originalUrl.indexOf("?");
  const params = new URLSearchParams(questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1));
  // Preserve repeated values so Zod rejects them instead of choosing one.
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = schema.safeParse(query);
  if (result.success) return result.data;
  const detail = schema === paginationSchema ? "Los parámetros de paginación no son válidos." : "Los parámetros de consulta no son válidos.";
  throw new HttpError(400, detail, {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: issue.path[0], code: "invalid_value",
        detail: Object.hasOwn(paginationSchema.shape, issue.path[0])
          ? "Se requiere un entero positivo dentro del intervalo admitido." : "Valor de consulta no válido." }]),
  });
}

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

export function validateId(id, field = "id") {
  const result = idSchema.safeParse(id);
  if (!result.success) {
    throw new HttpError(400, "El identificador no es válido.", {
      errors: result.error.issues.map(issue => ({ source: "path", field,
        code: issue.params?.publicCode ?? "invalid_format", detail: issue.message })),
    });
  }
  return result.data;
}
