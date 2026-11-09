import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { idSchema } from "../../http/validation.js";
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
const activationSchema = z.strictObject({});
const administrationSchema = z.strictObject({
  administrativeRole: z.enum(["general_administrator", "establishment_manager"]).nullable(),
  managedEstablishmentId: idSchema.nullable(),
}).superRefine((value, context) => {
  if (value.managedEstablishmentId !== null && value.administrativeRole !== "establishment_manager") {
    context.addIssue({ code: "custom", path: ["managedEstablishmentId"],
      message: "Solo un gestor puede tener un establecimiento asignado.", params: { publicCode: "invalid_value" } });
  }
});
const positiveInteger = z.string().regex(/^\d+$/u).transform(Number)
  .refine(value => Number.isSafeInteger(value) && value > 0);
const adminUsersQuerySchema = z.strictObject({
  page: positiveInteger.optional().default(1),
  pageSize: positiveInteger.refine(value => value <= 100).optional().default(20),
});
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

export function validateAdministration(body) {
  return validateBody(administrationSchema, body, "Los datos administrativos no son válidos.");
}

export function validateActivation(body) {
  if (body !== undefined) validateBody(activationSchema, body, "La activación no admite datos de negocio.");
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

export function validateAdminUsersQuery(req) {
  const questionMark = req.originalUrl.indexOf("?");
  const params = new URLSearchParams(questionMark === -1 ? "" : req.originalUrl.slice(questionMark + 1));
  // Preserve repeated values so strict Zod validation rejects them rather than choosing one.
  const query = Object.fromEntries([...new Set(params.keys())].map(key => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const result = adminUsersQuerySchema.safeParse(query);
  if (result.success) return result.data;
  throw new HttpError(400, "Los parámetros de paginación no son válidos.", {
    errors: result.error.issues.flatMap(issue => issue.code === "unrecognized_keys"
      ? issue.keys.map(field => ({ source: "query", field, code: "unknown_field", detail: "Parámetro de consulta no admitido." }))
      : [{ source: "query", field: issue.path[0], code: "invalid_value", detail: "Se requiere un entero positivo dentro del intervalo admitido." }]),
  });
}
