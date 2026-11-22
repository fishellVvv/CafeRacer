import { randomUUID } from "node:crypto";
import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { logger } from "../../logging/logger.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { lockAdministrativeContext } from "../users/users.service.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { lockManagedRoute } from "../routes/routes.repository.js";
import { lockEvent, lockRide } from "../activities/activities.repository.js";
import { createAssociationProof } from "./association-proof.js";
import { insertFile } from "./files.repository.js";

async function targetRoots(client, target) {
  const queries = {
    establishment: "SELECT est_id AS establishment_id FROM public.establishments WHERE est_id=$1",
    route: "SELECT rte_est_responsible_id AS establishment_id FROM public.routes WHERE rte_id=$1",
    event: "SELECT evt_est_id AS establishment_id FROM public.events WHERE evt_id=$1",
    ride: "SELECT ord_est_id AS establishment_id, ord_rte_id AS route_id FROM public.organized_rides WHERE ord_id=$1",
    merchandise: "SELECT mpr_id FROM public.merchandise_products WHERE mpr_id=$1",
  };
  const { rows } = await client.query(queries[target.targetType], [target.targetId]);
  return rows[0];
}

async function authorizeTarget(client, context, sid, target, insert) {
  const roots = await targetRoots(client, target);
  // Establishment roots precede users, routes and activities in the existing protocol.
  if (roots?.establishment_id && !await lockEstablishment(client, roots.establishment_id))
    throw new HttpError(404, "No se ha encontrado el recurso solicitado.");
  const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
  if (!roots) throw new HttpError(404, "No se ha encontrado el recurso solicitado.");
  if (target.targetType === "route") {
    const route = await lockManagedRoute(client, target.targetId);
    if (!route) throw new HttpError(404, "No se ha encontrado el recurso solicitado.");
    if (context.administrativeRole !== "general_administrator" &&
        !(context.administrativeRole === "establishment_manager" && context.managedEstablishmentId &&
          context.managedEstablishmentId === route.rte_est_responsible_id))
      throw new HttpError(403, "No dispone de permisos para gestionar este recurso.");
  } else if (target.targetType === "merchandise") {
    if (context.administrativeRole !== "general_administrator") throw new HttpError(403, "No dispone de permisos para gestionar este recurso.");
    const { rows } = await client.query("SELECT mpr_id FROM public.merchandise_products WHERE mpr_id=$1 FOR UPDATE", [target.targetId]);
    if (!rows.length) throw new HttpError(404, "No se ha encontrado el recurso solicitado.");
  } else {
    if (target.targetType === "ride") await lockManagedRoute(client, roots.route_id);
    const row = target.targetType === "event" ? await lockEvent(client, target.targetId)
      : target.targetType === "ride" ? await lockRide(client, target.targetId) : roots;
    if (!row) throw new HttpError(404, "No se ha encontrado el recurso solicitado.");
    const current = { establishment_id: target.targetType === "event" ? row.evt_est_id
      : target.targetType === "ride" ? row.ord_est_id : roots.establishment_id };
    if (current.establishment_id !== roots.establishment_id ||
        (target.targetType === "ride" && row.ord_rte_id !== roots.route_id))
      throw new HttpError(409, "El recurso ha cambiado; vuelva a intentarlo.");
    authorizeEstablishmentManagement(context, current.establishment_id);
  }
  if (!validSession()) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
  return insert ? insert(client, validSession) : undefined;
}

async function inTransaction(context, sid, target, insert) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const result = await authorizeTarget(client, context, sid, target, insert);
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function uploadFile(context, sid, file, { storage, proofSecret, sessionSecret }) {
  if (typeof proofSecret !== "string" || proofSecret.length < 32 || proofSecret === sessionSecret)
    throw new HttpError(503, "La carga no está disponible temporalmente.");
  await inTransaction(context, sid, file);
  const pathname = `uploads/${randomUUID()}`;
  let locator, thumbnailLocator = null;
  try {
    locator = await storage.upload(file.thumbnail ? `${pathname}/large.webp` : pathname, file.bytes, file.mimeType);
    if (file.thumbnail)
      thumbnailLocator = await storage.upload(`${pathname}/thumbnail.webp`, file.thumbnail.bytes, file.thumbnail.mimeType);
  }
  catch {
    // A failed provider response can still leave an object; never log provider details.
    logger.warn({ event: "files.upload.storage_unconfirmed" });
    throw new HttpError(503, "El almacenamiento no está disponible temporalmente.");
  }
  try {
    return await inTransaction(context, sid, file, async (client, validSession) => {
      const fileId = await insertFile(client, file, locator, thumbnailLocator);
      const associationProof = createAssociationProof({ userId: context.id, fileId, kind: file.kind,
        targetType: file.targetType, targetId: file.targetId }, proofSecret);
      if (!validSession()) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
      return { fileId, kind: file.kind, originalName: file.originalName, mimeType: file.mimeType,
        sizeBytes: String(file.sizeBytes), width: file.width, height: file.height, associationProof };
    });
  } catch (error) {
    // No distributed rollback: an unreferenced object may need API-273 cleanup.
    logger.warn({ event: "files.upload.possible_orphan" });
    throw error;
  }
}
