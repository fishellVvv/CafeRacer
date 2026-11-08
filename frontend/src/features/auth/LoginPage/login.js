import { authJson, AuthRequestError, isObject, isIdentifier, credentialMessages } from "../auth.js";

function isSessionUser(user) {
  return isObject(user) && Object.keys(user).sort().join(",") === "administrativeRole,id,managedEstablishmentId,name" &&
    isIdentifier(user.id) && typeof user.name === "string" && user.name.trim() !== "" &&
    [null, "establishment_manager", "general_administrator"].includes(user.administrativeRole) &&
    (user.managedEstablishmentId === null || (user.administrativeRole === "establishment_manager" && isIdentifier(user.managedEstablishmentId)));
}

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

export async function getSession({ signal }) {
  const { status, data } = await authJson("/api/v1/auth/session", { signal, headers: { Accept: "application/json" } });
  if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "authenticated,user" ||
      typeof data.authenticated !== "boolean" || (data.authenticated ? !isSessionUser(data.user) : data.user !== null)) {
    throw new AuthRequestError();
  }
  return data.authenticated ? { authenticated: true, user: { id: data.user.id, name: data.user.name,
    administrativeRole: data.user.administrativeRole, managedEstablishmentId: data.user.managedEstablishmentId } }
    : { authenticated: false, user: null };
}
