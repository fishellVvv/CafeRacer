import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { idSchema } from "../../http/validation.js";

const instant = z.iso.datetime({ offset: true }).refine(value =>
  !value.startsWith("0000-") && /T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u.test(value) && Number.isFinite(Date.parse(value)));
const fields = {
  startsAt: instant, endsAt: instant,
  capacity: z.number().int().positive().max(2147483647),
  creditCost: z.number().int().nonnegative().max(2147483647),
};
const creation = z.strictObject(fields);
const edition = z.strictObject({ ...fields, establishmentId: idSchema }).partial()
  .refine(value => Object.keys(value).length > 0);
const dateQuery = z.strictObject({ date: z.iso.date().refine(value => !value.startsWith("0000-")) });

export function validateAvailabilityQuery(req) {
  const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = dateQuery.safeParse(query);
  if (result.success) return result.data.date;
  throw new HttpError(400, "Se requiere únicamente una fecha de calendario YYYY-MM-DD válida.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro no admitido." }))
      : [{ source: "query", field: "date", code: "invalid_value", detail: "Debe indicar una única fecha válida." }]),
  });
}

export function validateParkingBody(body, partial = false) {
  const result = (partial ? edition : creation).safeParse(body);
  if (result.success) return result.data;
  throw new HttpError(422, "Los datos del bloque de aparcamiento no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "body", field: "/" + field.replaceAll("~", "~0").replaceAll("/", "~1"),
        code: "unknown_field", detail: "Propiedad no admitida." }))
      : [{ source: "body", field: issue.path.length ? "/" + issue.path.join("/") : "", code: "invalid_value",
        detail: "El dato no respeta el tipo o formato requerido." }]),
  });
}
