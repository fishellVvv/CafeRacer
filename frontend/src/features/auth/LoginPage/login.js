import { authJson, AuthRequestError, isObject, credentialMessages } from "../auth.js";
import { isSessionUser } from "../session.js";

export async function loginUser(values, { csrfToken, signal }) {
  const { status, data } = await authJson("/api/v1/auth/login", {
    method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ email: values.email.trim(), password: values.password }),
  }, { mutation: true, fieldMessages: credentialMessages });
  if (status !== 200 || !isObject(data) || Object.keys(data).length !== 1 || !isSessionUser(data.user)) {
    throw new AuthRequestError(undefined, { uncertain: true });
  }
  // Only GET /session establishes the displayed session state, never this response alone.
}
