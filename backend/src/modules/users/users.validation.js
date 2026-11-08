import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { emailSchema, passwordSchema } from "../../security/credentials.validation.js";

// PostgreSQL TEXT cannot represent NUL. Do not impose undocumented contact limits.
const text = z.string().refine(value => /\S/u.test(value) && !value.includes("\0"));
const registrationSchema = z.strictObject({
  name: text,
  lastName: text,
  phone: text,
  email: emailSchema,
  password: passwordSchema,
});
const profileSchema = z.strictObject({ name: text.optional(), lastName: text.optional(), phone: text.optional() })
  .refine(value => Object.keys(value).length > 0);
const emailChangeSchema = z.strictObject({ currentPassword: passwordSchema, newEmail: emailSchema });
const passwordChangeSchema = z.strictObject({ currentPassword: passwordSchema, newPassword: passwordSchema });
const pointer = key => "/" + key.replaceAll("~", "~0").replaceAll("/", "~1");

export function validateRegistration(body) {
  return validateBody(registrationSchema, body, "Los datos de registro no son válidos.");
}

export function validateProfile(body) {
  return validateBody(profileSchema, body, "Los datos de perfil no son válidos.");
}

export function validateEmailChange(body) {
  return validateBody(emailChangeSchema, body, "Los datos de cambio de correo no son válidos.");
}

export function validatePasswordChange(body) {
  return validateBody(passwordChangeSchema, body, "Los datos de cambio de contraseña no son válidos.");
}

function validateBody(schema, body, detail) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const errors = result.error.issues.flatMap(issue => {
    if (issue.code === "unrecognized_keys") return issue.keys.map(key => ({
      source: "body", field: pointer(key), code: "unknown_field", detail: "Propiedad no admitida.",
    }));
    const field = issue.path.length ? pointer(issue.path[0]) : "";
    const missing = issue.path.length && body !== null && typeof body === "object" &&
      !Object.hasOwn(body, issue.path[0]);
    const code = issue.params?.publicCode ?? (issue.code === "invalid_type"
      ? missing ? "required" : "invalid_type" : issue.path.length === 0 ? "invalid_value" : "invalid_format");
    return [{ source: "body", field, code, detail: code === "required"
      ? "Dato obligatorio ausente." : field === "/password"
        ? "La contraseña debe ser una cadena de entre 15 y 128 caracteres."
        : "El dato no respeta el tipo o formato requerido." }];
  });
  throw new HttpError(422, detail, { errors });
}

export function validateRegistrationQuery(req) {
  const query = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  if (query.size) throw new HttpError(400, "Esta operación no admite parámetros de consulta.", {
    errors: [...new Set(query.keys())].map(field => ({ source: "query", field,
      code: "unknown_field", detail: "Parámetro de consulta no admitido." })),
  });
}
