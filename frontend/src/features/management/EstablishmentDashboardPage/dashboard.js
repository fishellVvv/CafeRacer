import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";
const exact = (value, keys) => isObject(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
const instant = value => typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
export const dashboardKey = (actorId, id) => ["private", "establishmentDashboard", actorId, id];
export const dashboardOptions = (actorId, id) => ({ queryKey: dashboardKey(actorId, id), meta: { private: true }, gcTime: 0, staleTime: Infinity,
  retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`/api/v1/establishments/${id}/dashboard`, { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !exact(data, ["establishmentId", "indicators", "upcomingActivities", "upcomingParkingBlocks"]) || !isIdentifier(data.establishmentId) || data.establishmentId !== id ||
      !exact(data.indicators, ["upcomingEvents", "upcomingRides", "futureConfirmedReservations", "upcomingParkingBlocks", "promotionalBalance"]) ||
      !Object.values(data.indicators).every(value => Number.isSafeInteger(value) && value >= 0) ||
      !Array.isArray(data.upcomingActivities) || data.upcomingActivities.length > 5 || !data.upcomingActivities.every(item => exact(item, ["type", "id", "title", "startsAt", "publicationStatus", "cancelled"]) &&
        ["event", "ride"].includes(item.type) && isIdentifier(item.id) && typeof item.title === "string" && instant(item.startsAt) && ["unpublished", "published", "withdrawn"].includes(item.publicationStatus) && item.cancelled === false) ||
      !Array.isArray(data.upcomingParkingBlocks) || data.upcomingParkingBlocks.length > 5 || !data.upcomingParkingBlocks.every(item => exact(item, ["id", "startsAt", "endsAt", "cancelled", "capacity", "availablePlaces", "creditCost"]) && isIdentifier(item.id) && instant(item.startsAt) && instant(item.endsAt) && item.cancelled === false && Number.isSafeInteger(item.capacity) && item.capacity > 0 && Number.isSafeInteger(item.availablePlaces) && item.availablePlaces >= 0 && item.availablePlaces <= item.capacity && Number.isSafeInteger(item.creditCost) && item.creditCost >= 0)) throw new AuthRequestError();
    return data;
  } });
