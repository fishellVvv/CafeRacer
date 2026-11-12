import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { lockProduct, lockProductImages } from "../merchandise/merchandise.repository.js";
import { validatePublishedProductImages } from "../merchandise/merchandise.validation.js";
import { recordMerchandiseChange } from "../audit/audit.service.js";
import { applyGalleryUpdate } from "./gallery.service.js";

export async function replaceMerchandiseGallery(context, sid, id, images, proofSecret) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const product = await lockProduct(client, id);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (context.administrativeRole !== "general_administrator") throw new HttpError(403, "No dispone de permisos para gestionar este producto.");
    if (!product) throw new HttpError(404, "No se ha encontrado el producto solicitado.");
    const result = await applyGalleryUpdate(client, context, "merchandise", id, images, proofSecret, recordMerchandiseChange);
    if (product.mpr_publication_status === "published") validatePublishedProductImages(await lockProductImages(client, id));
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23503") throw new HttpError(422, "Algún archivo ya no está disponible.");
    throw error;
  } finally { client.release(); }
}
