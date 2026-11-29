import { parkingKey } from "../../parking/parking.js";
import { ownParkingReservationsOptions } from "../../parking/reservations.js";

// API-230 orders by confirmation, so every page is needed to select by service time.
export const upcomingReservationsOptions = userId => ({
  queryKey: [...parkingKey(userId), "own-reservations", "upcoming"],
  meta: { private: true }, staleTime: 0, gcTime: 0, retry: false,
  refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    // Allow an immediately cancelled observer to stop before starting HTTP.
    await Promise.resolve();
    signal.throwIfAborted();
    const items = new Map(), cutoff = Date.now();
    let page = 1, hasNextPage = true;
    while (hasNextPage) {
      const result = await ownParkingReservationsOptions(userId, page, 100).queryFn({ signal });
      signal.throwIfAborted();
      for (const item of result.items) {
        if (item.status === "confirmed" && Date.parse(item.startsAt) > cutoff) items.set(item.id, item);
        else items.delete(item.id);
      }
      hasNextPage = result.pagination.hasNextPage;
      page += 1;
    }
    return [...items.values()];
  },
});
