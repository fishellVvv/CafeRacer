import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { toEstablishmentSummary } from "./establishment-summary.mapper.js";
import { listActiveEstablishments } from "./list-establishments.repository.js";

const querySchema = z.strictObject({});

export async function listEstablishments(req, res) {
  // Inspect all query names, including duplicates and prototype-like names,
  // independently of the Express query parser's limits and normalization.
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

  const rows = await listActiveEstablishments();
  res.json({ items: rows.map(toEstablishmentSummary) });
}
