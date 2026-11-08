import { z } from "zod";
import { HttpError } from "../../http/http-error.js";

// PostgreSQL TEXT cannot represent NUL. Do not impose undocumented contact limits.
const text = z.string().refine(value => /\S/u.test(value) && !value.includes("\0"));
const password = z.string().superRefine((value, context) => {
  // Count Unicode code points; preserve the exact password, including whitespace.
  const length = [...value].length;
  if (length < 15 || length > 128) context.addIssue({
    code: "custom",
    params: { publicCode: length < 15 ? "too_short" : "too_long" },
    message: "La contraseña debe contener entre 15 y 128 caracteres.",
  });
});
const registrationSchema = z.strictObject({
  name: text,
  lastName: text,
  phone: text,
  email: z.string().trim().pipe(z.email()),
  password,
});
const pointer = key => "/" + key.replaceAll("~", "~0").replaceAll("/", "~1");

export function validateRegistration(body) {
  const result = registrationSchema.safeParse(body);
  if (result.success) return result.data;
  const errors = result.error.issues.flatMap(issue => {
    if (issue.code === "unrecognized_keys") return issue.keys.map(key => ({
      source: "body", field: pointer(key), code: "unknown_field", detail: "Propiedad no admitida.",
    }));
    const field = issue.path.length ? pointer(issue.path[0]) : "";
    const missing = issue.path.length && body !== null && typeof body === "object" &&
      !Object.hasOwn(body, issue.path[0]);
    const code = issue.params?.publicCode ?? (issue.code === "invalid_type"
      ? missing ? "required" : "invalid_type" : "invalid_format");
    return [{ source: "body", field, code, detail: code === "required"
      ? "Dato obligatorio ausente." : field === "/password"
        ? "La contraseña debe ser una cadena de entre 15 y 128 caracteres."
        : "El dato no respeta el tipo o formato requerido." }];
  });
  throw new HttpError(422, "Los datos de registro no son válidos.", { errors });
}

export function validateRegistrationQuery(req) {
  const query = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  if (query.size) throw new HttpError(400, "Esta operación no admite parámetros de consulta.", {
    errors: [...new Set(query.keys())].map(field => ({ source: "query", field,
      code: "unknown_field", detail: "Parámetro de consulta no admitido." })),
  });
}
