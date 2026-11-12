import { AuthRequestError } from "../../auth/auth.js";
import { parseImageGallery } from "../../imageGalleries.js";

export const publicImagesKey = id => ["establishments", "images", id];
export const publicImagesOptions = id => ({ queryKey: publicImagesKey(id), staleTime: 60_000, retry: false,
  refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    // Public views must not read an inactive establishment through an admin session.
    const response = await fetch(`/api/v1/establishments/${id}/images`, {
      credentials: "omit", cache: "no-store", signal, headers: { Accept: "application/json" },
    });
    if (response.status !== 200 || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new AuthRequestError();
    const data = await response.json(); signal.throwIfAborted();
    return parseImageGallery(data);
  } });
