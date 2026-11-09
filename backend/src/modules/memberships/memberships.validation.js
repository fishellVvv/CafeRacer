import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { membershipPlans } from "./memberships.service.js";

const quoteSchema = z.strictObject({ plan: z.enum(membershipPlans.map(plan => plan.code)) });
const money = z.string().regex(/^\d+\.\d{2}$/u);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).refine(value =>
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
const requestSchema = z.strictObject({ plan: quoteSchema.shape.plan, acceptedConditions: z.strictObject({
  months: z.number().int().positive(), totalPriceEur: money, monthlyPriceEur: money,
  referenceDate: date, endDate: date, estimatedAmountEur: money,
}) });
const changeSchema = requestSchema.extend({ conditionsVersion: z.number().int().positive() });
const confirmationSchema = z.strictObject({ conditionsVersion: z.number().int().positive() });

export function validateMembershipRequest(body, updating = false) {
  return validateBody(body, updating ? changeSchema : requestSchema);
}

export function validateMembershipConfirmation(body) {
  return validateBody(body, confirmationSchema);
}

function validateBody(body, schema) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const pointer = parts => parts.map(part => "/" + String(part).replaceAll("~", "~0").replaceAll("/", "~1")).join("");
  throw new HttpError(422, "Los datos de la solicitud no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(key => ({ source: "body", field: pointer([...issue.path, key]), code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: pointer(issue.path), code: "invalid_value", detail: "El dato no respeta el tipo o formato requerido." }]),
  });
}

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
