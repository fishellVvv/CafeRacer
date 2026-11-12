import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { lockEvent } from "../activities/activities.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordEventChange } from "../audit/audit.service.js";
import { applyGalleryUpdate } from "./gallery.service.js";

export async function replaceEventGallery(context, sid, eventId, images, proofSecret) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const { rows } = await client.query("SELECT evt_est_id FROM public.events WHERE evt_id=$1", [eventId]);
    const establishmentId = rows[0]?.evt_est_id;
    if (establishmentId) await lockEstablishment(client, establishmentId);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (!establishmentId) throw new HttpError(404, "No se ha encontrado el evento solicitado.");
    authorizeEstablishmentManagement(context, establishmentId);
    const event = await lockEvent(client, eventId);
    if (!event) throw new HttpError(404, "No se ha encontrado el evento solicitado.");
    if (event.evt_est_id !== establishmentId) throw new HttpError(409, "El evento ha cambiado; vuelva a consultarlo.");
    const result = await applyGalleryUpdate(client, context, "event", eventId, images, proofSecret, recordEventChange);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23503") throw new HttpError(422, "Algún archivo ya no está disponible.");
    throw error;
  } finally { client.release(); }
}
