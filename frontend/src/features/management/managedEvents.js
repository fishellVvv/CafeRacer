import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";

const common = ["type", "id", "title", "establishmentId", "establishmentName", "startsAt", "expectedEndAt", "cancelled", "publicationStatus"];
const detailFields = [...common, "description", "accessMode", "capacity", "creditCost", "registrationStartsAt", "registrationEndsAt", "availablePlaces"];
const exact = (value, fields) => isObject(value) && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
const text = value => typeof value === "string" && Boolean(value.trim());
const instant = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u.test(value) && Number.isFinite(Date.parse(value)) && !value.startsWith("0000-") &&
  new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
const integer = (value, min) => Number.isInteger(value) && value >= min && value <= 2147483647;
function parse(value, detail, establishmentId, id) {
  if (!exact(value, detail ? detailFields : common) || value.type !== "event" || !isIdentifier(value.id) ||
    (id && value.id !== id) || value.establishmentId !== establishmentId || !text(value.establishmentName) || !text(value.title) ||
    !instant(value.startsAt) || !instant(value.expectedEndAt) || Date.parse(value.startsAt) >= Date.parse(value.expectedEndAt) ||
    typeof value.cancelled !== "boolean" || !["unpublished", "published", "withdrawn"].includes(value.publicationStatus)) throw new AuthRequestError();
  if (detail) {
    if (!text(value.description) || !["informational", "registered_users", "active_members"].includes(value.accessMode)) throw new AuthRequestError();
    const fields = [value.capacity, value.creditCost, value.registrationStartsAt, value.registrationEndsAt, value.availablePlaces];
    if (value.accessMode === "informational" ? fields.some(item => item !== null) :
      !integer(value.capacity, 1) || !integer(value.creditCost, 0) || !Number.isInteger(value.availablePlaces) ||
      value.availablePlaces > value.capacity || !instant(value.registrationStartsAt) || !instant(value.registrationEndsAt) ||
      Date.parse(value.registrationStartsAt) >= Date.parse(value.registrationEndsAt) || Date.parse(value.registrationEndsAt) > Date.parse(value.startsAt)) throw new AuthRequestError();
  }
  return { ...value };
}
const policy = { meta: { private: true }, staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false };
const base = id => `/api/v1/establishments/${id}/events`;
export const eventsKey = (actor, id) => ["private", "managed-events", actor, id];
export const eventListOptions = (actor, id, page, filters) => ({ ...policy, queryKey: [...eventsKey(actor, id), "list", page, filters], queryFn: async ({ signal }) => {
  const params = new URLSearchParams({ page, pageSize: 20 }); for (const [key, value] of Object.entries(filters)) if (value.trim()) params.set(key, value.trim());
  const { status, data } = await authJson(`${base(id)}?${params}`, { signal, headers: { Accept: "application/json" } });
  if (status !== 200 || !exact(data, ["items", "pagination"]) || !Array.isArray(data.items) || data.items.length > 20 || !exact(data.pagination, ["page", "pageSize", "hasNextPage"]) || data.pagination.page !== page || data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
  const seen = new Set(); return { ...data, items: data.items.map(item => { const parsed = parse(item, false, id); if (seen.has(parsed.id)) throw new AuthRequestError(); seen.add(parsed.id); return parsed; }) };
} });
export const eventDetailOptions = (actor, establishment, id) => ({ ...policy, enabled: Boolean(id), queryKey: [...eventsKey(actor, establishment), id], queryFn: async ({ signal }) => {
  const { status, data } = await authJson(`${base(establishment)}/${id}`, { signal, headers: { Accept: "application/json" } });
  if (status !== 200) throw new AuthRequestError(); return parse(data, true, establishment, id);
} });
export async function saveEvent(establishment, id, data, csrfToken, signal) {
  const { status, data: result } = await authJson(base(establishment) + (id ? `/${id}` : ""), { method: id ? "PATCH" : "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(data) },
  { mutation: true, fieldMessages: Object.fromEntries([...detailFields, "establishmentId"].map(field => [field, "Revisa este campo."])) });
  try { if (status !== (id ? 200 : 201)) throw new Error(); return parse(result, true, data.establishmentId ?? establishment, id); }
  catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}

export async function changeEventState(establishment, event, action, csrfToken, signal) {
  if (!["publish", "withdraw", "cancel"].includes(action)) throw new TypeError("Acción no válida.");
  const { status, data } = await authJson(`${base(establishment)}/${event.id}/${action}`, { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } }, { mutation: true });
  try {
    const result = parse(data, true, establishment, event.id);
    if (status !== 200 || (action === "cancel" ? !result.cancelled || result.publicationStatus !== event.publicationStatus :
      result.publicationStatus !== (action === "publish" ? "published" : "withdrawn") || result.cancelled !== event.cancelled)) throw new Error();
    return result;
  } catch { throw new AuthRequestError(undefined, { uncertain: true }); }
}
