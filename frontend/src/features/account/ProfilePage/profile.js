import { authJson, AuthRequestError, contactMessages, isIdentifier, isObject, validateContact } from "../../auth/auth.js";

export const profileKey = userId => ["private", "profile", userId];
export const editableFields = ["name", "lastName", "phone"];

export function accountProfile(status, data, userId, mutation = false) {
  if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "email,id,lastName,name,phone" ||
      !isIdentifier(data.id) || data.id !== userId || Object.keys(validateContact(data)).length ||
      typeof data.email !== "string" || !data.email.trim() || data.email.includes("\0")) {
    throw new AuthRequestError(undefined, { uncertain: mutation });
  }
  return data;
}

export async function getProfile(userId, { signal }) {
  const { status, data } = await authJson("/api/v1/users/me", { signal, headers: { Accept: "application/json" } });
  signal?.throwIfAborted();
  return accountProfile(status, data, userId);
}

export function profileOptions(userId) {
  return { queryKey: profileKey(userId), queryFn: ({ signal }) => getProfile(userId, { signal }),
    meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false,
    refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false };
}

export async function updateProfile(userId, changes, { csrfToken, signal }) {
  const { status, data } = await authJson("/api/v1/users/me", {
    method: "PATCH", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(Object.fromEntries(editableFields.filter(field => Object.hasOwn(changes, field)).map(field => [field, changes[field]]))),
  }, { mutation: true, fieldMessages: contactMessages });
  signal?.throwIfAborted();
  return accountProfile(status, data, userId, true);
}
