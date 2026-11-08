import { authJson, AuthRequestError, credentialMessages, validateCredentials } from "../../../auth/auth.js";
import { accountProfile } from "../profile.js";

export const emailChangeMessages = { newEmail: credentialMessages.email, currentPassword: credentialMessages.password };
export function validateEmailChange(values) {
  const errors = validateCredentials({ email: values.newEmail, password: values.currentPassword });
  return Object.fromEntries(Object.keys(errors).map(field => [field === "email" ? "newEmail" : "currentPassword", errors[field]]));
}

export async function changeEmail(userId, values, { csrfToken, signal }) {
  const { status, data } = await authJson("/api/v1/users/me/email-change", {
    method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ currentPassword: values.currentPassword, newEmail: values.newEmail.trim() }),
  }, { mutation: true, fieldMessages: emailChangeMessages });
  signal?.throwIfAborted();
  const updated = accountProfile(status, data, userId, true);
  if (updated.email !== values.newEmail.trim()) throw new AuthRequestError(undefined, { uncertain: true });
  // Validate the acknowledgement, then discard it: this response grants no authenticated context.
}
