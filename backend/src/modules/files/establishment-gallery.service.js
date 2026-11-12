import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordEstablishmentGalleryChange } from "../audit/audit.service.js";
import { applyGalleryUpdate } from "./gallery.service.js";

export async function replaceEstablishmentGallery(context, sid, id, images, proofSecret) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const establishment = await lockEstablishment(client, id);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (!establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    authorizeEstablishmentManagement(context, id);
    const result = await applyGalleryUpdate(client, context, "establishment", id, images, proofSecret, recordEstablishmentGalleryChange);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23503") throw new HttpError(422, "Algún archivo ya no está disponible.");
    throw error;
  } finally { client.release(); }
}
