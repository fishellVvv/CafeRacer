import { toEstablishmentSummary } from "./establishment-summary.mapper.js";
import { listActiveEstablishments } from "./list-establishments.repository.js";
import { validateEstablishmentsQuery } from "./establishments.validation.js";

export async function listEstablishments(req, res) {
  validateEstablishmentsQuery(req);

  const rows = await listActiveEstablishments();
  res.json({ items: rows.map(toEstablishmentSummary) });
}
