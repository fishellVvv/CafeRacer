import { AuthRequestError } from "../../features/auth/auth.js";
import { parseImageGallery } from "../../features/imageGalleries.js";

const collection = type => ({ route: "routes", establishment: "establishments", event: "events", ride: "organized-rides" })[type];
export const publicImagesKey = (type, id) => ["event", "ride"].includes(type) ? ["activities", type, "images", id] : [collection(type), "images", id];
export const publicImagesOptions = (type, id) => ({ queryKey: publicImagesKey(type, id), staleTime: 60_000, retry: false,
  refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    // Public views must not gain access to private resources through an admin session.
    const response = await fetch(`/api/v1/${collection(type)}/${id}/images`, {
      credentials: "omit", cache: "no-store", signal, headers: { Accept: "application/json" },
    });
    if (response.status !== 200 || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new AuthRequestError();
    const data = await response.json(); signal.throwIfAborted();
    return parseImageGallery(data);
  } });
