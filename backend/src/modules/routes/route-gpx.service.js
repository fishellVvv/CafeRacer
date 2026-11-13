import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordRouteUpdate } from "../audit/audit.service.js";
import { verifyAssociationProof } from "../files/association-proof.js";
import { findGpxFile, findGpxRouteRoot, findGpxSourceRoutes, hasProtectedRide, lockManagedRoute, listRoutePoints, setRouteGpx } from "./routes.repository.js";
import { toManagedRouteDetail } from "./routes.mapper.js";

class RootsChanged extends Error {}
const compare = (a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0;
const key = route => `${route.rte_id}:${route.rte_est_responsible_id ?? ""}:${route.rte_publication_status}:${route.rte_fil_gpx_id ?? ""}`;

export async function replaceRouteGpx(context, sid, id, fileId, proof, proofSecret) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const destination = await findGpxRouteRoot(client, id);
      const sources = await findGpxSourceRoutes(client, fileId, context);
      const roots = [...(destination ? [destination] : []), ...sources];
      const establishments = [...new Set(roots.map(root => root.rte_est_responsible_id).filter(Boolean))].sort(compare);
      for (const establishmentId of establishments) if (!await lockEstablishment(client, establishmentId)) throw new RootsChanged();
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      if (!destination) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
      const routeIds = [...new Set(roots.map(root => root.rte_id))].sort(compare);
      let target;
      for (const routeId of routeIds) {
        const route = await lockManagedRoute(client, routeId);
        const expected = roots.find(root => root.rte_id === routeId);
        if (!route || key(route) !== key(expected)) throw new RootsChanged();
        if (routeId === id) target = route;
      }
      if (context.administrativeRole !== "general_administrator" &&
          !(context.administrativeRole === "establishment_manager" && context.managedEstablishmentId !== null &&
            context.managedEstablishmentId === target.rte_est_responsible_id))
        throw new HttpError(403, "No dispone de permisos para editar esta ruta.");
      const currentSources = await findGpxSourceRoutes(client, fileId, context);
      const locked = new Set(roots.map(key));
      if (currentSources.some(route => !locked.has(key(route)))) throw new RootsChanged();
      const file = await findGpxFile(client, fileId);
      if (!file || file.fil_file_kind !== "gpx" || file.fil_mime_type !== "application/gpx+xml" ||
          BigInt(file.fil_size_bytes) <= 0n || BigInt(file.fil_size_bytes) > 4194304n || file.fil_width !== null || file.fil_height !== null)
        throw new HttpError(422, "El archivo no es un GPX válido disponible.");
      if (target.rte_fil_gpx_id !== fileId && !currentSources.some(route => route.rte_id !== id) &&
          !verifyAssociationProof(proof, { userId: context.id, fileId, kind: "gpx", targetType: "route", targetId: id }, proofSecret))
        throw new HttpError(422, "No se ha acreditado la autorización para asociar el archivo.");
      if (await hasProtectedRide(client, id)) throw new HttpError(409, "La ruta está protegida por reservas confirmadas de una salida no finalizada.");
      await setRouteGpx(client, id, fileId);
      if (target.rte_fil_gpx_id !== fileId)
        await recordRouteUpdate(client, context.id, id, { gpxFileId: target.rte_fil_gpx_id }, { gpxFileId: fileId });
      const updated = await lockManagedRoute(client, id);
      const result = toManagedRouteDetail(updated, await listRoutePoints(id, client));
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error instanceof RootsChanged || ["40P01", "40001"].includes(error.code)) && attempt < 2) continue;
      if (error instanceof RootsChanged || ["40P01", "40001"].includes(error.code)) throw new HttpError(409, "La ruta ha cambiado; vuelva a consultarla.");
      if (error.code === "23503") throw new HttpError(422, "El archivo ya no está disponible.");
      throw error;
    } finally { client.release(); }
  }
}
