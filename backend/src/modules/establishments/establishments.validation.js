export { validateId as validateEstablishmentId } from "../../http/validation.js";
export { validateStrictEmptyQuery as validateEstablishmentsQuery } from "../../http/validation.js";
import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { idSchema } from "../../http/validation.js";
import { emailSchema } from "../../security/credentials.validation.js";

const text = z.string().refine(value => /\S/u.test(value) && !value.includes("\0"));
const optionalText = text.nullable().optional();
const phone = text.refine(value => /^\+?[\d\s().-]+$/u.test(value.trim()) && /\d/u.test(value));
const service = z.strictObject({ typeId: idSchema, available: z.boolean(), name: optionalText, description: optionalText });
const serviceEdition = service.partial().refine(value => Object.keys(value).length > 0);
const fields = {
  tradeName: text, address: text, description: optionalText,
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
  openingHours: optionalText, contactPhone: phone.nullable().optional(),
  contactEmail: emailSchema.nullable().optional(), operationalNotices: optionalText,
};
const creation = z.strictObject({ ...fields, active: z.boolean(), services: z.array(service).optional() })
  .refine(value => (value.latitude == null) === (value.longitude == null) &&
  (!value.active || (value.latitude != null && value.longitude != null)), { path: ["latitude"] });
const edition = z.strictObject(fields).partial().refine(value => Object.keys(value).length > 0);
const operationalEdition = z.strictObject({ openingHours: fields.openingHours, contactPhone: fields.contactPhone,
  contactEmail: fields.contactEmail, operationalNotices: fields.operationalNotices }).refine(value => Object.keys(value).length > 0);
const availability = z.strictObject({ available: z.boolean() });

export function validateEstablishmentCreation(body) {
  return validateBody(creation, body);
}

export function validateEstablishmentEdition(body) {
  return validateBody(edition, body);
}

export function validateServiceBody(body, partial = false) {
  return validateBody(partial ? serviceEdition : service, body);
}

export function validateOperationalEdition(body) { return validateBody(operationalEdition, body); }
export function validateServiceAvailability(body) { return validateBody(availability, body); }

function validateBody(schema, body) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos del establecimiento no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(key => ({ source: "body", field: "/" + [...issue.path, key].join("/"), code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? "/" + issue.path.join("/") : "", code: "invalid_value",
        detail: "El dato no respeta el tipo o formato requerido." }]),
  });
}
