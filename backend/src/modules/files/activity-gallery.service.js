import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { lockManagedRoute } from "../routes/routes.repository.js";
import { lockEvent, lockRide } from "../activities/activities.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { recordEventChange, recordRideUpdate, recordEstablishmentGalleryChange, recordRouteUpdate, recordMerchandiseChange } from "../audit/audit.service.js";
import { lockProduct, lockProductImages } from "../merchandise/merchandise.repository.js";
import { validatePublishedProductImages } from "../merchandise/merchandise.validation.js";
import { findReusableManagedImages } from "./gallery.repository.js";
import { applyGalleryUpdate } from "./gallery.service.js";

class RootsChanged extends Error {}
const compareIds = (a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0;
const rootKey = root => `${root.type}:${root.id}:${root.establishment_id ?? ""}:${root.route_id ?? ""}:${root.publication_status ?? ""}`;

async function findDestination(client, type, id) {
  const sql = type === "merchandise"
    ? "SELECT 'merchandise' AS type,mpr_id AS id,NULL::bigint AS establishment_id,NULL::bigint AS route_id,mpr_publication_status AS publication_status FROM public.merchandise_products WHERE mpr_id=$1"
    : type === "route"
    ? "SELECT 'route' AS type,rte_id AS id,rte_est_responsible_id AS establishment_id,rte_id AS route_id,rte_publication_status AS publication_status FROM public.routes WHERE rte_id=$1"
    : type === "establishment"
    ? "SELECT 'establishment' AS type,est_id AS id,est_id AS establishment_id,NULL::bigint AS route_id FROM public.establishments WHERE est_id=$1"
    : type === "event"
    ? "SELECT 'event' AS type,evt_id AS id,evt_est_id AS establishment_id,NULL::bigint AS route_id FROM public.events WHERE evt_id=$1"
    : "SELECT 'ride' AS type,ord_id AS id,ord_est_id AS establishment_id,ord_rte_id AS route_id FROM public.organized_rides WHERE ord_id=$1";
  return (await client.query(sql, [id])).rows[0];
}

export async function replaceActivityGallery(context, sid, type, id, images, proofSecret) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const destination = await findDestination(client, type, id);
      const ids = images.map(image => image.fileId);
      const discovered = await findReusableManagedImages(client, ids, context);
      const roots = [...(destination ? [destination] : []), ...discovered];
      const establishments = [...new Set(roots.map(root => root.establishment_id).filter(Boolean))].sort(compareIds);
      for (const establishment of establishments) if (!await lockEstablishment(client, establishment)) throw new RootsChanged();
      const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
      if (!destination) throw new HttpError(404, "No se ha encontrado la actividad solicitada.");
      const productIds = [...new Set(roots.filter(root => root.type === "merchandise").map(root => root.id))].sort(compareIds);
      for (const productId of productIds) {
        const product = await lockProduct(client, productId);
        const expected = roots.find(root => root.type === "merchandise" && root.id === productId);
        if (!product || product.mpr_publication_status !== expected.publication_status) throw new RootsChanged();
      }
      const routeIds = [...new Set(roots.map(root => root.route_id).filter(Boolean))].sort(compareIds);
      for (const routeId of routeIds) {
        const route = await lockManagedRoute(client, routeId);
        const expected = roots.find(root => root.type === "route" && root.id === routeId);
        if (!route || (expected && (route.rte_est_responsible_id !== expected.establishment_id ||
            route.rte_publication_status !== expected.publication_status))) throw new RootsChanged();
      }
      for (const resourceType of ["event", "ride"]) {
        const resourceIds = [...new Set(roots.filter(root => root.type === resourceType).map(root => root.id))].sort(compareIds);
        for (const resourceId of resourceIds) {
          const row = await (resourceType === "event" ? lockEvent : lockRide)(client, resourceId);
          const expected = roots.find(root => root.type === resourceType && root.id === resourceId);
          if (!row || (resourceType === "event" ? row.evt_est_id : row.ord_est_id) !== expected.establishment_id ||
              (resourceType === "ride" && row.ord_rte_id !== expected.route_id)) throw new RootsChanged();
        }
      }
      const currentDestination = await findDestination(client, type, id);
      if (!currentDestination || rootKey(currentDestination) !== rootKey(destination)) throw new RootsChanged();
      if (type === "merchandise") {
        if (context.administrativeRole !== "general_administrator")
          throw new HttpError(403, "No dispone de permisos para gestionar este producto.");
      } else if (type === "route") {
        if (context.administrativeRole !== "general_administrator" &&
            !(context.administrativeRole === "establishment_manager" && context.managedEstablishmentId !== null &&
              context.managedEstablishmentId === currentDestination.establishment_id))
          throw new HttpError(403, "No dispone de permisos para editar esta ruta.");
      } else authorizeEstablishmentManagement(context, currentDestination.establishment_id);
      const current = await findReusableManagedImages(client, ids, context);
      const locked = new Set(roots.map(rootKey));
      if (current.some(root => !locked.has(rootKey(root)))) throw new RootsChanged();
      const reusable = new Set(current.filter(root => root.type !== type || root.id !== id).map(root => root.file_id));
      const result = await applyGalleryUpdate(client, context, type, id, images, proofSecret,
        type === "merchandise" ? recordMerchandiseChange : type === "route" ? recordRouteUpdate : type === "establishment" ? recordEstablishmentGalleryChange :
          type === "event" ? recordEventChange : recordRideUpdate, reusable);
      if (type === "merchandise" && currentDestination.publication_status === "published")
        validatePublishedProductImages(await lockProductImages(client, id));
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error instanceof RootsChanged || error.code === "40P01") && attempt < 2) continue;
      if (error instanceof RootsChanged || error.code === "40P01") throw new HttpError(409, "La actividad ha cambiado; vuelva a consultarla.");
      if (error.code === "23503") throw new HttpError(422, "Algún archivo ya no está disponible.");
      throw error;
    } finally { client.release(); }
  }
}
