import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";
import { parkingKey } from "./parking.js";

const instant = value => typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
const fields = "canCancel,cancellationOrigin,cancelledAt,confirmedAt,creditsSpent,endsAt,establishmentId,id,resourceId,resourceTitle,resourceType,startsAt,status";
function isParkingReservation(row) {
  return isObject(row) && Object.keys(row).sort().join(",") === fields && isIdentifier(row.id) &&
    row.resourceType === "parking" && isIdentifier(row.resourceId) && isIdentifier(row.establishmentId) && row.resourceTitle === null &&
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
  if (status !== 201 || !isParkingReservation(data) || data.resourceId !== blockId || data.status !== "confirmed") {
    throw new AuthRequestError(undefined, { uncertain: true });
  }
  return data;
}

// A small read-only inspection for IF-18, not the full IF-17 interface.
export const ownParkingReservationsOptions = (actorId, page) => ({
  queryKey: [...parkingKey(actorId), "own-reservations", page], meta: { private: true },
  staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`/api/v1/me/reservations?` + new URLSearchParams({ page, pageSize: 20 }),
      { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "items,pagination" ||
        !Array.isArray(data.items) || data.items.length > 20 || !data.items.every(isParkingReservation) ||
        !isObject(data.pagination) || Object.keys(data.pagination).sort().join(",") !== "hasNextPage,page,pageSize" ||
        data.pagination.page !== page || data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
    return data;
  },
});
