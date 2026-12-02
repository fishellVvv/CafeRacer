import { AuthRequestError } from "../../auth/auth.js";
import { blocksOptions } from "../../parking/parking.js";
import { eventListOptions } from "../managedEvents.js";
import { rideListOptions } from "../managedRides.js";

export function reservationResourceOptions(actor, establishment, type) {
  return {
    queryKey: ["private", "reservation-resources", actor, establishment, type],
    enabled: Boolean(type), meta: { private: true }, staleTime: 0, gcTime: 0, retry: false,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      if (type === "parking") return (await blocksOptions(actor, establishment).queryFn({ signal })).items;
      const options = type === "event" ? eventListOptions : rideListOptions;
      const items = [], seen = new Set();
      for (let page = 1; ; page++) {
        signal.throwIfAborted();
        const result = await options(actor, establishment, page, {}).queryFn({ signal });
        signal.throwIfAborted();
        if (result.pagination.hasNextPage && result.items.length === 0) throw new AuthRequestError();
        for (const item of result.items) if (!seen.has(item.id)) { seen.add(item.id); items.push(item); }
        if (!result.pagination.hasNextPage) return items;
      }
    },
  };
}
