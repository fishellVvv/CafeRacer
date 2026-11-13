import { AuthRequestError } from "../../auth/auth.js";

export async function readGpx(type, id, signal) {
  const path = type === "ride" ? `/api/v1/organized-rides/${id}/route/gpx` : `/api/v1/routes/${id}/gpx`;
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    headers: { Accept: "application/gpx+xml, application/problem+json" } });
  if (response.status !== 200) throw new AuthRequestError(response.status);
  if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/gpx+xml" ||
      !/^attachment(?:;|$)/iu.test(response.headers.get("content-disposition") ?? "") ||
      !response.headers.get("cache-control")?.split(",").some(value => value.trim().toLowerCase() === "no-store")) throw new AuthRequestError();
  const blob = await response.blob(); signal.throwIfAborted();
  if (!blob.size) throw new AuthRequestError(); return blob;
}

export function saveGpx(blob) {
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  try { link.href = url; link.download = "ruta.gpx"; document.body.append(link); link.click(); }
  finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 0); }
}
