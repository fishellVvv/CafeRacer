import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
export { validateId as validateEstablishmentId } from "../../http/validation.js";

const querySchema = z.strictObject({});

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
