import { authJson, AuthRequestError, credentialMessages, validatePassword } from "../../../auth/auth.js";

export const passwordChangeMessages = { currentPassword: credentialMessages.password, newPassword: credentialMessages.password };
export function validatePasswordChange(values) {
  return Object.fromEntries(Object.keys(passwordChangeMessages).flatMap(field => {
    const error = validatePassword(values[field]);
    return error ? [[field, error]] : [];
  }));
}

export async function changePassword(values, { csrfToken, signal }) {
  const { status } = await authJson("/api/v1/users/me/password-change", {
    method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ currentPassword: values.currentPassword, newPassword: values.newPassword }),
  }, { mutation: true, fieldMessages: passwordChangeMessages, empty: true });
  signal?.throwIfAborted();
  if (status !== 204) throw new AuthRequestError(undefined, { uncertain: true });
}
