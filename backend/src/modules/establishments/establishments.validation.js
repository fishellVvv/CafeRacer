import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

const querySchema = z.strictObject({});
const maximumId = "9223372036854775807";
const idSchema = z.string().superRefine((value, context) => {
  if (value.length === 0 || /\D/u.test(value) ||
    (value.length > 1 && value.startsWith("0"))) {
    context.addIssue({
      code: "custom",
      message: "El identificador debe respetar el formato decimal positivo del contrato.",
      params: { publicCode: "invalid_format" },
    });
  } else if (value === "0" || value.length > maximumId.length ||
    (value.length === maximumId.length && value > maximumId)) {
    // Compare canonical decimal strings without losing BIGINT precision.
    context.addIssue({
      code: "custom",
      message: `El identificador debe estar entre 1 y ${maximumId}.`,
      params: { publicCode: "out_of_range" },
    });
  }
});

export function validateEstablishmentId(id) {
  const result = idSchema.safeParse(id);
  if (!result.success) {
    throw new HttpError(400, "El identificador no es válido.", {
      errors: result.error.issues.map((issue) => ({
        source: "path",
        field: "id",
        code: issue.params?.publicCode ?? "invalid_format",
        detail: issue.message,
      })),
    });
  }
  return result.data;
}

export function validateEstablishmentsQuery(req) {
  // Inspect every name independently of the Express parser's limits.
  const questionMark = req.originalUrl.indexOf("?");
  const query = Object.fromEntries(new URLSearchParams(
    questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1),
  ));

  if (!querySchema.safeParse(query).success) {
    throw new HttpError(400, "Esta consulta no admite parámetros.", {
      errors: Object.keys(query).map((field) => ({
        source: "query",
        field,
        code: "unknown_field",
        detail: "Parámetro de consulta no admitido.",
      })),
    });
  }
}
