import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";
import { isService } from "../../management/operational.js";

const exact = (value, fields) => isObject(value) && Object.keys(value).sort().join(",") === fields.slice().sort().join(",");
const nonblank = value => typeof value === "string" && !!value.trim();
const optionalText = value => value === null || nonblank(value);
const fields = ["id", "tradeName", "address", "active", "description", "latitude", "longitude", "openingHours", "contactPhone", "contactEmail", "operationalNotices", "services"];
export const adminDetailKey = (actorId, id) => ["private", "adminEstablishment", actorId, id];
export const typesKey = actorId => ["private", "serviceTypes", actorId];
const policy = { meta: { private: true }, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false };

export function isAdminEstablishment(item) {
  const coordinates = item?.latitude === null && item?.longitude === null && item?.active === false ||
    Number.isFinite(item?.latitude) && Math.abs(item.latitude) <= 90 && Number.isFinite(item?.longitude) && Math.abs(item.longitude) <= 180;
  return exact(item, fields) && isIdentifier(item.id) && nonblank(item.tradeName) && nonblank(item.address) && typeof item.active === "boolean" && coordinates &&
    ["description", "openingHours", "contactPhone", "contactEmail", "operationalNotices"].every(field => optionalText(item[field])) &&
    Array.isArray(item.services) && item.services.every(isService);
}
export const detailOptions = (actorId, id) => ({ ...policy, queryKey: adminDetailKey(actorId, id),
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`/api/v1/admin/establishments/${id}`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isAdminEstablishment(data) || data.id !== id) throw new AuthRequestError();
    return data;
  } });
export const serviceTypesOptions = actorId => ({ ...policy, queryKey: typesKey(actorId), queryFn: async ({ signal }) => {
  const { status, data } = await authJson("/api/v1/admin/service-types", { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !exact(data, ["items"]) || !Array.isArray(data.items) || !data.items.every(item =>
    exact(item, ["id", "name"]) && isIdentifier(item.id) && nonblank(item.name))) throw new AuthRequestError();
  return data.items;
} });
export async function createEstablishment(data, { csrfToken, signal }) {
  const response = await authJson("/api/v1/admin/establishments", { method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(data) }, { mutation: true });
  signal.throwIfAborted();
  if (response.status !== 201 || !isAdminEstablishment(response.data)) throw new AuthRequestError(undefined, { uncertain: true });
  return response.data;
}

export async function editEstablishment(id, changes, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/establishments/${id}`, { method: "PATCH", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(changes) }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !isAdminEstablishment(data) || data.id !== id) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export async function saveStructuralService(id, serviceId, changes, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/establishments/${id}/services${serviceId ? `/${serviceId}` : ""}`,
    { method: serviceId ? "PATCH" : "POST", signal,
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(changes) }, { mutation: true });
  signal.throwIfAborted();
  if (status !== (serviceId ? 200 : 201) || !isService(data) || (serviceId && data.id !== serviceId)) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export async function changeEstablishmentStatus(id, active, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/establishments/${id}/${active ? "activate" : "deactivate"}`,
    { method: "POST", signal, headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !exact(data, ["active"]) || data.active !== active) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}
