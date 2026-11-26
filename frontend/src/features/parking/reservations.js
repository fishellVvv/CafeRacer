import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";
import { parkingKey } from "./parking.js";

const instant = value => typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
const fields = "canCancel,cancellationOrigin,cancelledAt,confirmedAt,creditsSpent,endsAt,establishmentId,id,resourceId,resourceTitle,resourceType,startsAt,status";
export function isOwnReservation(row) {
  return isObject(row) && Object.keys(row).sort().join(",") === fields && isIdentifier(row.id) &&
    ["parking", "event", "ride"].includes(row.resourceType) && isIdentifier(row.resourceId) && isIdentifier(row.establishmentId) &&
    (row.resourceType === "parking" ? row.resourceTitle === null : typeof row.resourceTitle === "string" && Boolean(row.resourceTitle.trim())) &&
    instant(row.startsAt) && instant(row.endsAt) && instant(row.confirmedAt) && Number.isInteger(row.creditsSpent) &&
    row.creditsSpent >= 0 && row.creditsSpent <= 2147483647 && typeof row.canCancel === "boolean" &&
    (row.status === "confirmed" ? row.cancelledAt === null && row.cancellationOrigin === null
      : row.status === "cancelled" && instant(row.cancelledAt) && !row.canCancel &&
        ["user", "administrative", "resource_cancellation", "account_deactivation"].includes(row.cancellationOrigin));
}

export async function confirmParkingReservation(blockId, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/parking-blocks/${blockId}/reservations`, {
    method: "POST", signal, headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
  }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 201 || !isOwnReservation(data) || data.resourceType !== "parking" || data.resourceId !== blockId || data.status !== "confirmed") {
    throw new AuthRequestError(undefined, { uncertain: true });
  }
  return data;
}

// The paginated personal history is shared by the account and confirmation flows.
export const ownParkingReservationsOptions = (actorId, page, pageSize = 20) => ({
  queryKey: [...parkingKey(actorId), "own-reservations", page, ...(pageSize === 20 ? [] : [pageSize])], meta: { private: true },
  staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`/api/v1/me/reservations?` + new URLSearchParams({ page, pageSize }),
      { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "items,pagination" ||
        !Array.isArray(data.items) || data.items.length > pageSize || !data.items.every(isOwnReservation) ||
        !isObject(data.pagination) || Object.keys(data.pagination).sort().join(",") !== "hasNextPage,page,pageSize" ||
        data.pagination.page !== page || data.pagination.pageSize !== pageSize || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
    return data;
  },
});

export async function confirmEventReservation(eventId, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/events/${eventId}/reservations`, { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 201 || !isOwnReservation(data) || data.resourceType !== "event" || data.resourceId !== eventId || data.status !== "confirmed")
    throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export async function confirmRideReservation(rideId, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/organized-rides/${rideId}/reservations`, { method: "POST", signal,
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 201 || !isOwnReservation(data) || data.resourceType !== "ride" || data.resourceId !== rideId || data.status !== "confirmed")
    throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}

export const ownReservationDetailOptions = (actorId, id) => ({
  queryKey: [...parkingKey(actorId), "own-reservations", "detail", id], meta: { private: true },
  staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`/api/v1/me/reservations/${id}`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isOwnReservation(data) || data.id !== id) throw new AuthRequestError();
    return data;
  },
});
