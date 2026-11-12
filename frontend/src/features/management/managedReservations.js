import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";
import { isOwnReservation } from "../parking/reservations.js";

const base = id => `/api/v1/establishments/${id}/reservations`;
const policy = { meta: { private: true }, staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false };
export function parseManagedReservation(value, detail, id) {
  if (!isObject(value)) throw new AuthRequestError();
  const { participant, canCancelAdministratively, ...reservation } = value;
  const keys = detail ? "email,id,lastName,name,phone" : "id,lastName,name";
  if (!isOwnReservation(reservation) || (id && reservation.id !== id) || typeof canCancelAdministratively !== "boolean" ||
      !isObject(participant) || Object.keys(participant).sort().join(",") !== keys || !isIdentifier(participant.id) ||
      typeof participant.name !== "string" || !participant.name.trim() || typeof participant.lastName !== "string" || !participant.lastName.trim() ||
      (detail && ![participant.email, participant.phone].every(value => value === null || typeof value === "string"))) throw new AuthRequestError();
  return value;
}
export const managedReservationsOptions = (actor, establishment, page, filter) => ({ ...policy,
  queryKey: ["private", "managed-reservations", actor, establishment, "list", page, filter?.type ?? null, filter?.id ?? null],
  queryFn: async ({ signal }) => {
    const params = new URLSearchParams({ page, pageSize: 20 });
    if (filter) { params.set("resourceType", filter.type); params.set("resourceId", filter.id); }
    const { status, data } = await authJson(`${base(establishment)}?${params}`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "items,pagination" || !Array.isArray(data.items) || data.items.length > 20 ||
      !isObject(data.pagination) || Object.keys(data.pagination).sort().join(",") !== "hasNextPage,page,pageSize" || data.pagination.page !== page ||
      data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
    return { ...data, items: data.items.map(item => parseManagedReservation(item, false)) };
  },
});
export const managedReservationDetailOptions = (actor, establishment, id) => ({ ...policy, enabled: Boolean(id),
  queryKey: ["private", "managed-reservations", actor, establishment, "detail", id],
  queryFn: async ({ signal }) => { const { status, data } = await authJson(`${base(establishment)}/${id}`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted(); if (status !== 200) throw new AuthRequestError(); return parseManagedReservation(data, true, id); },
});
