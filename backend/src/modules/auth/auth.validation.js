import { z } from "zod";
import { HttpError } from "../../http/http-error.js";
import { emailSchema, passwordSchema } from "../../security/credentials.validation.js";

const loginSchema = z.strictObject({ email: emailSchema, password: passwordSchema });
const pointer = key => "/" + key.replaceAll("~", "~0").replaceAll("/", "~1");

export function validateLogin(body) {
  const result = loginSchema.safeParse(body);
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
    return [{ source: "body", field, code, detail: "El dato no respeta el contrato de acceso." }];
  });
  throw new HttpError(422, "Los datos de acceso no son válidos.", { errors });
}

export function validateAuthQuery(req) {
  const query = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
  if (query.size) throw new HttpError(400, "Esta operación no admite parámetros de consulta.", {
    errors: [...new Set(query.keys())].map(field => ({ source: "query", field,
      code: "unknown_field", detail: "Parámetro de consulta no admitido." })),
  });
}
