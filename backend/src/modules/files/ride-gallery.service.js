import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { lockManagedRoute } from "../routes/routes.repository.js";
import { lockRide } from "../activities/activities.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordRideUpdate } from "../audit/audit.service.js";
import { applyGalleryUpdate } from "./gallery.service.js";

class RideRootsChanged extends Error {}

export async function replaceRideGallery(context, sid, rideId, images, proofSecret) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const { rows } = await client.query("SELECT ord_est_id,ord_rte_id FROM public.organized_rides WHERE ord_id=$1", [rideId]);
      const roots = rows[0];
      if (roots) await lockEstablishment(client, roots.ord_est_id);
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      if (!roots) throw new HttpError(404, "No se ha encontrado la salida solicitada.");
      await lockManagedRoute(client, roots.ord_rte_id);
      const ride = await lockRide(client, rideId);
      if (!ride) throw new HttpError(404, "No se ha encontrado la salida solicitada.");
      if (ride.ord_est_id !== roots.ord_est_id || ride.ord_rte_id !== roots.ord_rte_id) throw new RideRootsChanged();
      authorizeEstablishmentManagement(context, ride.ord_est_id);
      const result = await applyGalleryUpdate(client, context, "ride", rideId, images, proofSecret, recordRideUpdate);
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if (error instanceof RideRootsChanged && attempt < 2) continue;
      if (error instanceof RideRootsChanged) throw new HttpError(409, "La salida ha cambiado; vuelva a consultarla.");
      if (error.code === "23503") throw new HttpError(422, "Algún archivo ya no está disponible.");
      throw error;
    } finally { client.release(); }
  }
}
