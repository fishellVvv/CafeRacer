import { z } from "zod";
import { idSchema, validatePaginationQuery } from "../../http/validation.js";
import { HttpError } from "../../http/http-error.js";

const schema = z.strictObject({ type: z.enum(["all", "events", "rides"]).default("all") });

export function validateManagedActivitiesQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  const filters = {};
  for (const [key, allowed] of [["name", null], ["status", ["unpublished", "published", "withdrawn", "cancelled"]], ["period", ["upcoming", "past"]]]) {
    const values = params.getAll(key);
    if (values.length > 1 || (values.length && (!values[0].trim() || values[0].includes("\0") || (allowed && !allowed.includes(values[0]))))) throw new HttpError(400, "Los filtros de actividad no son válidos.");
    if (values.length) filters[key] = values[0].trim();
    params.delete(key);
  }
  return { ...validatePaginationQuery({ originalUrl: `/?${params}` }), ...filters };
}

export function validateActivitiesQuery(req) {
  const questionMark = req.originalUrl.indexOf("?");
  const params = new URLSearchParams(questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1));
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = schema.safeParse(query);
  if (result.success) return result.data.type;
  throw new HttpError(400, "Los parámetros de la agenda no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: "type", code: "invalid_value", detail: "Indica un único tipo válido: all, events o rides." }]),
  });
}

const eventText = z.string().refine(value => /\S/u.test(value) && !value.includes("\0"));
const instant = z.iso.datetime({ offset: true }).refine(value => Number.isFinite(Date.parse(value)));
const eventFields = { title: eventText, description: eventText, startsAt: instant, expectedEndAt: instant,
  accessMode: z.enum(["informational", "registered_users", "active_members"]),
  capacity: z.number().int().min(1).max(2147483647).nullable().optional(),
  creditCost: z.number().int().min(0).max(2147483647).nullable().optional(),
  registrationStartsAt: instant.nullable().optional(), registrationEndsAt: instant.nullable().optional() };
const eventCreate = z.strictObject(eventFields);
const eventPatch = z.strictObject({ ...eventFields, establishmentId: idSchema.optional() }).partial()
  .refine(value => Object.keys(value).length > 0);

export function validateEventInput(body, partial = false) {
  const result = (partial ? eventPatch : eventCreate).safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos del evento no son válidos.", { errors: result.error.issues.flatMap(issue =>
    issue.code === "unrecognized_keys" ? issue.keys.map(key => ({ source: "body", field: `/${key}`, code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? `/${issue.path.join("/")}` : "", code: "invalid_value", detail: "El dato no respeta el tipo o formato requerido." }]) });
}

export function validateEventState(event) {
  const booking = [event.capacity, event.creditCost, event.registrationStartsAt, event.registrationEndsAt];
  if (Date.parse(event.expectedEndAt) <= Date.parse(event.startsAt) ||
      (event.accessMode === "informational" ? booking.some(value => value !== null) :
        booking.some(value => value === null) || Date.parse(event.registrationStartsAt) >= Date.parse(event.registrationEndsAt) ||
        Date.parse(event.registrationEndsAt) > Date.parse(event.startsAt)))
    throw new HttpError(422, "Las fechas o condiciones de inscripción no son coherentes.");
}

const rideCreate = z.strictObject({
  title: eventText, meetingPoint: eventText,
  description: eventText.nullable().optional(), participationConditions: eventText.nullable().optional(),
  routeId: idSchema, startsAt: instant, expectedEndAt: instant,
  capacity: z.number().int().min(1).max(2147483647),
  creditCost: z.number().int().min(0).max(2147483647),
  registrationStartsAt: instant, registrationEndsAt: instant,
});

const ridePatch = rideCreate.extend({ establishmentId: idSchema }).partial()
  .refine(value => Object.keys(value).length > 0);

export function validateRideInput(body, partial = false) {
  const result = (partial ? ridePatch : rideCreate).safeParse(body);
  if (!result.success) throw new HttpError(422, "Los datos de la salida no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(key => ({ source: "body", field: `/${key}`, code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? `/${issue.path.join("/")}` : "", code: "invalid_value", detail: "El dato no respeta el tipo o formato requerido." }]),
  });
  if (!partial) validateRideState(result.data);
  return result.data;
}

export function validateRideState(data) {
  if (Date.parse(data.expectedEndAt) <= Date.parse(data.startsAt) ||
      Date.parse(data.registrationStartsAt) >= Date.parse(data.registrationEndsAt) ||
      Date.parse(data.registrationEndsAt) > Date.parse(data.startsAt))
    throw new HttpError(422, "Las fechas de la salida no son coherentes.");
}
