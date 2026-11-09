import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { membershipPlans } from "./memberships.service.js";

const quoteSchema = z.strictObject({ plan: z.enum(membershipPlans.map(plan => plan.code)) });

export function validateQuoteQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = quoteSchema.safeParse(query);
  if (result.success) return result.data.plan;
  throw new HttpError(400, "Los parámetros de consulta no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: "plan", code: "invalid_value", detail: "Debe indicar una única modalidad válida." }]),
  });
}
