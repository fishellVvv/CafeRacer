import { z } from "zod";
import { idSchema } from "../../http/validation.js";
import { HttpError } from "../../http/http-error.js";

const text = z.string().refine(value => /\S/u.test(value) && !value.includes("\0"));
const optionalText = text.nullable().optional();
const distance = z.number().finite().min(0).max(99999999.99).refine(value => /^\d+(?:\.\d{1,2})?$/u.test(String(value))).nullable().optional();
const creation = z.strictObject({ name: text, difficulty: z.enum(["easy", "medium", "difficult"]),
  routeType: z.enum(["circular", "linear"]), shortDescription: optionalText, fullDescription: optionalText,
  geographicArea: optionalText, approximateDistanceKm: distance,
  estimatedDurationMinutes: z.number().int().min(1).max(2147483647).nullable().optional(),
  offroadPercentage: z.number().finite().min(0).max(100).nullable().optional() });

const edition = creation.partial().refine(value => Object.keys(value).length > 0);

export function validateRouteCreation(body, partial = false) {
  const result = (partial ? edition : creation).safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos de la ruta no son válidos.", { errors: result.error.issues.flatMap(issue =>
    issue.code === "unrecognized_keys" ? issue.keys.map(key => ({ source: "body", field: "/" + key, code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? "/" + issue.path.join("/") : "", code: "invalid_value", detail: "El dato no respeta el tipo o formato requerido." }]) });
}

const coordinate = (limit) => z.number().finite().min(-limit).max(limit).refine(value => /^-?\d+(?:\.\d{1,6})?$/u.test(String(value)));
const point = z.strictObject({ id: idSchema.optional(), sortOrder: z.number().int().min(-2147483648).max(2147483647),
  role: z.enum(["departure", "intermediate", "arrival"]), name: text.nullable().optional(),
  latitude: coordinate(90), longitude: coordinate(180), establishmentId: idSchema.nullable() });
export function validatePoints(body) {
  const result = z.strictObject({ points: z.array(point) }).safeParse(body);
  if (!result.success) throw new HttpError(422, "Los puntos de la ruta no son válidos.", { errors: result.error.issues.map(issue =>
    ({ source: "body", field: issue.path.length ? "/" + issue.path.join("/") : "", code: "invalid_value", detail: "El dato no respeta el tipo o formato requerido." })) });
  const points = result.data.points;
  if (new Set(points.map(item => item.sortOrder)).size !== points.length ||
    new Set(points.filter(item => item.id !== undefined).map(item => item.id)).size !== points.filter(item => item.id !== undefined).length)
    throw new HttpError(422, "Las posiciones y los identificadores de puntos no pueden repetirse.");
  return points;
}
