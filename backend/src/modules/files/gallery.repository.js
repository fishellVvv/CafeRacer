import { pool } from "../../db/pool.js";

export async function readEventGallery(id, actor) {
  const { rows } = await pool.query(`SELECT COALESCE(
    (SELECT jsonb_agg(jsonb_build_object('fileId',evi_fil_id::text,'isPrimary',evi_is_primary,'sortOrder',evi_sort_order)
       ORDER BY evi_sort_order) FROM public.event_images WHERE evi_evt_id=e.evt_id),'[]'::jsonb) AS items
    FROM public.events e WHERE e.evt_id=$1 AND (e.evt_publication_status='published' OR $2::text='general_administrator'
      OR ($2::text='establishment_manager' AND e.evt_est_id=$3::bigint))`,
  [id, actor?.administrativeRole ?? null, actor?.managedEstablishmentId ?? null]);
  return rows[0];
}

export async function listEventImages(client, id) {
  const { rows } = await client.query(`SELECT evi_fil_id AS "fileId",evi_is_primary AS "isPrimary",evi_sort_order AS "sortOrder"
    FROM public.event_images WHERE evi_evt_id=$1 ORDER BY evi_sort_order`, [id]);
  return rows;
}

export async function findImageFiles(client, ids) {
  if (!ids.length) return [];
  const { rows } = await client.query("SELECT fil_id,fil_file_kind FROM public.files WHERE fil_id=ANY($1::bigint[])", [ids]);
  return rows;
}

export async function replaceEventImages(client, id, images) {
  await client.query("DELETE FROM public.event_images WHERE evi_evt_id=$1", [id]);
  // Stable numeric file order coordinates FK checks with concurrent cleanup and other galleries.
  for (const image of [...images].sort((a, b) => BigInt(a.fileId) < BigInt(b.fileId) ? -1 : 1)) {
    await client.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,$3,$4)",
      [id, image.fileId, image.isPrimary, image.sortOrder]);
  }
}
