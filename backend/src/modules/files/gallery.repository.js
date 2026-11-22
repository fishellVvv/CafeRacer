import { pool } from "../../db/pool.js";

const resources = {
  establishment: { table: "establishments", id: "est_id", establishment: "est_id", publicCondition: "resource.est_active=true",
    images: "establishment_images", prefix: "esi", parent: "esi_est_id" },
  route: { table: "routes", id: "rte_id", establishment: "rte_est_responsible_id", publication: "rte_publication_status",
    images: "route_images", prefix: "rti", parent: "rti_rte_id" },
  merchandise: { table: "merchandise_products", id: "mpr_id", publication: "mpr_publication_status",
    images: "merchandise_product_images", prefix: "mpi", parent: "mpi_mpr_id" },
  event: { table: "events", id: "evt_id", establishment: "evt_est_id", publication: "evt_publication_status",
    images: "event_images", prefix: "evi", parent: "evi_evt_id" },
  ride: { table: "organized_rides", id: "ord_id", establishment: "ord_est_id", publication: "ord_publication_status",
    images: "organized_ride_images", prefix: "ori", parent: "ori_ord_id" },
};

async function readGallery(type, id, actor) {
  const r = resources[type];
  const { rows } = await pool.query(`SELECT COALESCE(
    (SELECT jsonb_agg(jsonb_build_object('fileId',${r.prefix}_fil_id::text,'isPrimary',${r.prefix}_is_primary,'sortOrder',${r.prefix}_sort_order)
       ORDER BY ${r.prefix}_sort_order) FROM public.${r.images} WHERE ${r.parent}=resource.${r.id}),'[]'::jsonb) AS items
    FROM public.${r.table} resource WHERE resource.${r.id}=$1 AND (${r.publicCondition ?? `resource.${r.publication}='published'`} OR $2::text='general_administrator'
      OR ($2::text='establishment_manager' AND resource.${r.establishment}=$3::bigint))`,
  [id, actor?.administrativeRole ?? null, actor?.managedEstablishmentId ?? null]);
  return rows[0];
}

export const readEventGallery = (id, actor) => readGallery("event", id, actor);
export const readRideGallery = (id, actor) => readGallery("ride", id, actor);
export const readEstablishmentGallery = (id, actor) => readGallery("establishment", id, actor);
export const readRouteGallery = (id, actor) => readGallery("route", id, actor);

export async function findAccessibleImage(type, resourceId, fileId, actor) {
  const r = resources[type];
  const managerCondition = r.establishment ? `OR ($3::text='establishment_manager' AND resource.${r.establishment}=$4::bigint)` : "";
  const { rows } = await pool.query(`SELECT f.fil_storage_locator,f.fil_mime_type,f.fil_thumbnail_storage_locator FROM public.${r.table} resource
    JOIN public.${r.images} image ON image.${r.parent}=resource.${r.id}
    JOIN public.files f ON f.fil_id=image.${r.prefix}_fil_id
    WHERE resource.${r.id}=$1 AND f.fil_id=$2 AND f.fil_file_kind='image'
      AND f.fil_mime_type IN ('image/jpeg','image/png','image/webp')
      AND (${r.publicCondition ?? `resource.${r.publication}='published'`} OR $3::text='general_administrator' ${managerCondition})`,
  r.establishment ? [resourceId, fileId, actor?.administrativeRole ?? null, actor?.managedEstablishmentId ?? null]
    : [resourceId, fileId, actor?.administrativeRole ?? null]);
  return rows[0];
}

export async function listGalleryImages(client, type, id) {
  const r = resources[type];
  const { rows } = await client.query(`SELECT ${r.prefix}_fil_id AS "fileId",${r.prefix}_is_primary AS "isPrimary",${r.prefix}_sort_order AS "sortOrder"
    FROM public.${r.images} WHERE ${r.parent}=$1 ORDER BY ${r.prefix}_sort_order`, [id]);
  return rows;
}

export async function findImageFiles(client, ids) {
  if (!ids.length) return [];
  const { rows } = await client.query("SELECT fil_id,fil_file_kind FROM public.files WHERE fil_id=ANY($1::bigint[])", [ids]);
  return rows;
}

export async function findReusableManagedImages(client, ids, actor) {
  if (!ids.length || !["general_administrator", "establishment_manager"].includes(actor.administrativeRole)) return [];
  const { rows } = await client.query(`
    SELECT 'establishment' AS type,e.est_id AS id,e.est_id AS establishment_id,NULL::bigint AS route_id,i.esi_fil_id AS file_id,NULL::text AS publication_status
    FROM public.establishment_images i JOIN public.establishments e ON e.est_id=i.esi_est_id
    WHERE i.esi_fil_id=ANY($1::bigint[]) AND ($2::text='general_administrator' OR e.est_id=$3::bigint)
    UNION ALL
    SELECT 'event',e.evt_id,e.evt_est_id,NULL::bigint,i.evi_fil_id,NULL::text
    FROM public.event_images i JOIN public.events e ON e.evt_id=i.evi_evt_id
    WHERE i.evi_fil_id=ANY($1::bigint[]) AND ($2::text='general_administrator' OR e.evt_est_id=$3::bigint)
    UNION ALL
    SELECT 'ride',r.ord_id,r.ord_est_id,r.ord_rte_id,i.ori_fil_id,NULL::text
    FROM public.organized_ride_images i JOIN public.organized_rides r ON r.ord_id=i.ori_ord_id
    WHERE i.ori_fil_id=ANY($1::bigint[]) AND ($2::text='general_administrator' OR r.ord_est_id=$3::bigint)
    UNION ALL
    SELECT 'route',r.rte_id,r.rte_est_responsible_id,r.rte_id,i.rti_fil_id,r.rte_publication_status
    FROM public.route_images i JOIN public.routes r ON r.rte_id=i.rti_rte_id
    WHERE i.rti_fil_id=ANY($1::bigint[]) AND ($2::text='general_administrator' OR r.rte_est_responsible_id=$3::bigint)
    UNION ALL
    SELECT 'merchandise',p.mpr_id,NULL::bigint,NULL::bigint,i.mpi_fil_id,p.mpr_publication_status
    FROM public.merchandise_product_images i JOIN public.merchandise_products p ON p.mpr_id=i.mpi_mpr_id
    WHERE i.mpi_fil_id=ANY($1::bigint[]) AND $2::text='general_administrator'`,
  [ids, actor.administrativeRole, actor.managedEstablishmentId]);
  return rows;
}

export async function replaceGalleryImages(client, type, id, images) {
  const r = resources[type];
  await client.query(`DELETE FROM public.${r.images} WHERE ${r.parent}=$1`, [id]);
  // Stable numeric file order coordinates FK checks with concurrent cleanup and other galleries.
  for (const image of [...images].sort((a, b) => BigInt(a.fileId) < BigInt(b.fileId) ? -1 : 1)) {
    await client.query(`INSERT INTO public.${r.images}(${r.parent},${r.prefix}_fil_id,${r.prefix}_is_primary,${r.prefix}_sort_order) VALUES ($1,$2,$3,$4)`,
      [id, image.fileId, image.isPrimary, image.sortOrder]);
  }
}
