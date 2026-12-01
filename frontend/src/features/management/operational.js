import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";

const exact = (value, keys) => isObject(value) && Object.keys(value).sort().join(",") === keys.slice().sort().join(",");
const optionalText = value => value === null || (typeof value === "string" && value.trim() !== "");
export const operationalFields = ["openingHours", "contactPhone", "contactEmail", "operationalNotices"];
export const operationalKey = (actorId, id) => ["private", "operational-info", actorId, id];
const base = id => `/api/v1/establishments/${id}`;
export function isService(item) {
  return exact(item, ["id", "type", "name", "description", "available"]) && isIdentifier(item.id) &&
    exact(item.type, ["id", "name"]) && isIdentifier(item.type.id) && typeof item.type.name === "string" && Boolean(item.type.name.trim()) &&
    optionalText(item.name) && optionalText(item.description) && typeof item.available === "boolean";
}
export function isOperationalInfo(value) {
  return exact(value, ["tradeName", ...operationalFields, "services"]) && typeof value.tradeName === "string" && Boolean(value.tradeName.trim()) && operationalFields.every(field => optionalText(value[field])) &&
    Array.isArray(value.services) && value.services.every(isService);
}
export const operationalOptions = (actorId, id) => ({ queryKey: operationalKey(actorId, id), meta: { private: true },
  staleTime: 0, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`${base(id)}/operational-info`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isOperationalInfo(data)) throw new AuthRequestError();
    return data;
  } });

export async function saveOperationalInfo(id, changes, { csrfToken, signal }) {
  const { status, data } = await authJson(`${base(id)}/operational-info`, { method: "PATCH", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(changes) }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !isOperationalInfo(data)) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export async function saveAvailability(id, serviceId, available, { csrfToken, signal }) {
  const { status, data } = await authJson(`${base(id)}/services/${serviceId}/availability`, { method: "PATCH", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify({ available }) }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !isService(data) || data.id !== serviceId) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}
