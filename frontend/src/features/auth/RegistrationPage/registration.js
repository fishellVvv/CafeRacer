const fields = ["name", "lastName", "phone", "email", "password"];
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const messages = {
  name: "Introduce tu nombre.", lastName: "Introduce tus apellidos.", phone: "Introduce tu teléfono.",
  email: "Introduce un correo electrónico válido.", password: "Utiliza entre 15 y 128 caracteres, sin recortar la contraseña.",
};

export function validateRegistration(values) {
  const errors = {};
  for (const field of fields) {
    if (typeof values[field] !== "string" || (field !== "password" && (!values[field].trim() || values[field].includes("\0")))) {
      errors[field] = messages[field];
    }
  }
  if (typeof values.email === "string" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(values.email.trim())) errors.email = messages.email;
  if (typeof values.password === "string" && ([...values.password].length < 15 || [...values.password].length > 128)) errors.password = messages.password;
  return errors;
}

export class RegistrationError extends Error {
  constructor(status, { fieldErrors = {}, uncertain = false } = {}) {
    super("No se ha podido completar el registro.");
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.uncertain = uncertain;
  }
}

async function responseJson(response, mutation) {
  const media = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!response.ok) {
    const fieldErrors = {};
    if (response.status === 422 && media === "application/problem+json") {
      try {
        const problem = await response.json();
        if (object(problem) && problem.status === 422 && Array.isArray(problem.errors)) {
          for (const issue of problem.errors) {
            if (object(issue) && issue.source === "body") {
              const field = fields.find(name => issue.field === "/" + name);
              if (field) fieldErrors[field] = messages[field];
            }
          }
        }
      } catch (error) { if (error.name === "AbortError") throw error; }
    }
    // Never render or retain server details, submitted values or raw problem objects.
    throw new RegistrationError(response.status, { fieldErrors, uncertain: mutation && response.status >= 500 });
  }
  if (media !== "application/json") throw new RegistrationError(undefined, { uncertain: mutation });
  try { return await response.json(); }
  catch (error) {
    if (error.name === "AbortError") throw error;
    throw new RegistrationError(undefined, { uncertain: mutation });
  }
}

export async function getRegistrationCsrf({ signal }) {
  let response;
  try {
    response = await fetch("/api/v1/auth/csrf", {
      headers: { Accept: "application/json" }, credentials: "same-origin", cache: "no-store", signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new RegistrationError();
  }
  const data = await responseJson(response, false);
  if (!object(data) || typeof data.csrfToken !== "string" || !/^[A-Za-z0-9_-]{43}$/u.test(data.csrfToken)) {
    throw new RegistrationError();
  }
  return data.csrfToken;
}

export async function registerUser(values, { csrfToken, signal }) {
  let response;
  try {
    response = await fetch("/api/v1/users", {
      method: "POST", credentials: "same-origin", cache: "no-store", signal,
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
      body: JSON.stringify(Object.fromEntries(fields.map(field => [field, field === "email" ? values[field].trim() : values[field]]))),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new RegistrationError(undefined, { uncertain: true });
  }
  const data = await responseJson(response, true);
  const maximum = "9223372036854775807";
  if (response.status !== 201 || !object(data) || Object.keys(data).length !== 1 ||
      typeof data.id !== "string" || !/^[1-9]\d*$/u.test(data.id) || data.id.length > maximum.length ||
      (data.id.length === maximum.length && data.id > maximum)) throw new RegistrationError(undefined, { uncertain: true });
  // The confirmation does not need to retain the identifier or create authenticated state.
}
