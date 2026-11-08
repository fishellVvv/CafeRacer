import { authJson, AuthRequestError, isIdentifier, isObject, validateCredentials, credentialMessages } from "../auth.js";

const fields = ["name", "lastName", "phone", "email", "password"];
const messages = { name: "Introduce tu nombre.", lastName: "Introduce tus apellidos.", phone: "Introduce tu teléfono.", ...credentialMessages };

export function validateRegistration(values) {
  const errors = {};
  for (const field of ["name", "lastName", "phone"]) {
    if (typeof values[field] !== "string" || !values[field].trim() || values[field].includes("\0")) errors[field] = messages[field];
  }
  return { ...errors, ...validateCredentials(values) };
}

export async function registerUser(values, { csrfToken, signal }) {
  const { status, data } = await authJson("/api/v1/users", {
    method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(Object.fromEntries(fields.map(field => [field, field === "email" ? values[field].trim() : values[field]]))),
  }, { mutation: true, fieldMessages: messages });
  if (status !== 201 || !isObject(data) || Object.keys(data).length !== 1 || !isIdentifier(data.id)) {
    throw new AuthRequestError(undefined, { uncertain: true });
  }
  // Confirmation does not retain identity or create authenticated state.
}
