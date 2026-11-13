import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordMerchandiseChange, recordMerchandisePublication } from "../audit/audit.service.js";
import { findAdminMerchandise, insertProduct, lockProduct, lockProductImages, merchandiseFields, updateProduct, updateProductStatus } from "./merchandise.repository.js";
import { toAdminMerchandise } from "./merchandise.mapper.js";
import { validateAdminMerchandiseBody, validatePublishedProductImages } from "./merchandise.validation.js";

export async function saveProduct(context, sid, data, id = null) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    const existing = id === null ? null : await lockProduct(client, id);
    if (id !== null && !existing) throw new HttpError(404, "No se ha encontrado el producto solicitado.");
    if (existing?.mpr_publication_status === "published") {
      const merged = Object.fromEntries(Object.entries(merchandiseFields).map(([field, column]) => [field, Object.hasOwn(data, field) ? data[field] : existing[column]]));
      const rows = await findAdminMerchandise(client, { id });
      const principal = rows.filter(row => row.mpi_is_primary === true && row.fil_file_kind === "image");
      if (!merged.name || !merged.description || !merged.category || !merged.priceEur || principal.length !== 1) {
        throw new HttpError(422, "El producto publicado debe conservar sus datos y su imagen principal válida.");
      }
    }
    const productId = id ?? await insertProduct(client, data);
    if (id !== null) await updateProduct(client, productId, data);
    const rows = await findAdminMerchandise(client, { id: productId });
    const result = toAdminMerchandise(rows);
    const changed = Object.keys(data).filter(key => !existing || existing[merchandiseFields[key]] !== result[key]);
    if (!existing || changed.length) await recordMerchandiseChange(client, context.id, productId,
      existing ? Object.fromEntries(changed.map(key => [key, existing[merchandiseFields[key]]])) : null,
      existing ? Object.fromEntries(changed.map(key => [key, result[key]])) : data);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function changeProductPublication(context, sid, id, action) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    // Coordinate on the product after the user/session, before touching its gallery.
    const product = await lockProduct(client, id);
    if (!product) throw new HttpError(404, "No se ha encontrado el producto solicitado.");
    const previous = product.mpr_publication_status;
    if ((action === "publish" && previous === "published") || (action === "withdraw" && previous !== "published")) {
      throw new HttpError(409, "La transición no está permitida para el estado actual.");
    }
    const next = action === "publish" ? "published" : "withdrawn";
    if (action === "publish") {
      const data = Object.fromEntries(Object.entries(merchandiseFields).map(([key, column]) => [key, product[column]]));
      validateAdminMerchandiseBody(data);
      const missing = ["name", "description", "category", "priceEur"].filter(field => data[field] === null);
      if (missing.length) throw new HttpError(422, "El producto no reúne los requisitos de publicación.", {
        errors: missing.map(field => ({ source: "body", field: `/${field}`, code: "required", detail: "Dato obligatorio para publicar." })) });
      validatePublishedProductImages(await lockProductImages(client, id));
    }
    await updateProductStatus(client, id, next);
    const result = toAdminMerchandise(await findAdminMerchandise(client, { id }));
    await recordMerchandisePublication(client, context.id, id, action, previous, next);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
