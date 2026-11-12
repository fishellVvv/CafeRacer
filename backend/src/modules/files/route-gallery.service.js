import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { lockManagedRoute } from "../routes/routes.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordRouteUpdate } from "../audit/audit.service.js";
import { applyGalleryUpdate } from "./gallery.service.js";

export async function replaceRouteGallery(context, sid, id, images, proofSecret) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    const route = await lockManagedRoute(client, id);
    if (!route) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
    if (context.administrativeRole !== "general_administrator" &&
        !(context.administrativeRole === "establishment_manager" && context.managedEstablishmentId !== null &&
          context.managedEstablishmentId === route.rte_est_responsible_id))
      throw new HttpError(403, "No dispone de permisos para editar esta ruta.");
    const result = await applyGalleryUpdate(client, context, "route", id, images, proofSecret, recordRouteUpdate);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23503") throw new HttpError(422, "Algún archivo ya no está disponible.");
    throw error;
  } finally { client.release(); }
}
