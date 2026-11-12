import { pool } from "../../db/pool.js";

export const routeSummaryFields = `rte_id, rte_name, rte_short_description, rte_geographic_area,
  rte_approximate_distance, rte_estimated_duration, rte_difficulty, rte_route_type,
  rte_offroad_percentage, (rte_fil_gpx_id IS NOT NULL) AS has_gpx`;

export async function listPublishedRoutes() {
  const { rows } = await pool.query(`SELECT ${routeSummaryFields} FROM public.routes
    WHERE rte_publication_status = 'published' ORDER BY lower(rte_name), rte_id`);
  return rows;
}

export async function findPublishedRoute(id) {
  const { rows } = await pool.query(`SELECT ${routeSummaryFields}, rte_full_description FROM public.routes
    WHERE rte_id = $1 AND rte_publication_status = 'published'`, [id]);
  return rows[0];
}

export async function listRoutePoints(id, client = pool) {
  const { rows } = await client.query(`SELECT rpt_id, rpt_sort_order, rpt_point_role, rpt_name,
    rpt_latitude, rpt_longitude, rpt_est_id FROM public.route_points
    WHERE rpt_rte_id = $1 ORDER BY rpt_sort_order`, [id]);
  return rows;
}

const managedFields = `${routeSummaryFields}, rte_full_description, rte_publication_status, rte_est_origin_id, rte_est_responsible_id, rte_fil_gpx_id`;

export async function listManagedRoutes(originId) {
  const { rows } = await pool.query(`SELECT ${managedFields} FROM public.routes
    WHERE ($1::bigint IS NULL OR rte_est_origin_id = $1) ORDER BY lower(rte_name), rte_id`, [originId]);
  return rows;
}

export async function findManagedRoute(id, originId) {
  const { rows } = await pool.query(`SELECT ${managedFields} FROM public.routes
    WHERE rte_id = $1 AND ($2::bigint IS NULL OR rte_est_origin_id = $2)`, [id, originId]);
  return rows[0];
}

export async function insertRoute(client, data, originId) {
  const { rows } = await client.query(`INSERT INTO public.routes
    (rte_name,rte_difficulty,rte_route_type,rte_short_description,rte_full_description,rte_geographic_area,
     rte_approximate_distance,rte_estimated_duration,rte_offroad_percentage,rte_publication_status,rte_est_origin_id,rte_est_responsible_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'unpublished',$10,$10) RETURNING ${routeSummaryFields}, rte_full_description,
      rte_publication_status,rte_est_origin_id,rte_est_responsible_id`,
  [data.name,data.difficulty,data.routeType,data.shortDescription ?? null,data.fullDescription ?? null,data.geographicArea ?? null,
    data.approximateDistanceKm ?? null,data.estimatedDurationMinutes ?? null,data.offroadPercentage ?? null,originId]);
  return rows[0];
}

export async function lockManagedRoute(client, id) {
  const { rows } = await client.query(`SELECT ${managedFields} FROM public.routes WHERE rte_id=$1 FOR UPDATE`, [id]);
  return rows[0];
}

export async function findGpxSourceRoutes(client, fileId, context) {
  const { rows } = await client.query(`SELECT rte_id,rte_est_responsible_id,rte_publication_status,rte_fil_gpx_id
    FROM public.routes WHERE rte_fil_gpx_id=$1 AND ($2::text='general_administrator' OR
      ($2::text='establishment_manager' AND rte_est_responsible_id=$3::bigint))`,
  [fileId, context.administrativeRole, context.managedEstablishmentId]);
  return rows;
}

export async function findGpxRouteRoot(client, id) {
  return (await client.query("SELECT rte_id,rte_est_responsible_id,rte_publication_status,rte_fil_gpx_id FROM public.routes WHERE rte_id=$1", [id])).rows[0];
}

export async function findGpxFile(client, id) {
  return (await client.query("SELECT fil_file_kind,fil_mime_type,fil_size_bytes,fil_width,fil_height FROM public.files WHERE fil_id=$1", [id])).rows[0];
}

export async function findDownloadableRouteGpx(id, actor) {
  const { rows } = await pool.query(`SELECT f.fil_storage_locator FROM public.routes r
    JOIN public.files f ON f.fil_id=r.rte_fil_gpx_id AND f.fil_file_kind='gpx' AND f.fil_mime_type='application/gpx+xml'
    WHERE r.rte_id=$1 AND (r.rte_publication_status='published' OR $2::text='general_administrator')`, [id, actor.administrativeRole]);
  return rows[0];
}

export async function findDownloadableRideGpx(id, actor) {
  const { rows } = await pool.query(`SELECT f.fil_storage_locator FROM public.organized_rides o
    JOIN public.routes r ON r.rte_id=o.ord_rte_id
    JOIN public.files f ON f.fil_id=r.rte_fil_gpx_id AND f.fil_file_kind='gpx' AND f.fil_mime_type='application/gpx+xml'
    WHERE o.ord_id=$1 AND (o.ord_publication_status='published' OR $2::text='general_administrator'
      OR ($2::text='establishment_manager' AND o.ord_est_id=$3::bigint))`, [id, actor.administrativeRole, actor.managedEstablishmentId]);
  return rows[0];
}

export async function setRouteGpx(client, id, fileId) {
  await client.query("UPDATE public.routes SET rte_fil_gpx_id=$2 WHERE rte_id=$1", [id, fileId]);
}

export async function hasProtectedRide(client, id) {
  const { rows } = await client.query(`SELECT EXISTS (SELECT 1 FROM public.organized_rides o
    JOIN public.reservations r ON r.rsv_ord_id=o.ord_id
    WHERE o.ord_rte_id=$1 AND o.ord_expected_end_at > clock_timestamp() AND r.rsv_status='confirmed') AS blocked`, [id]);
  return rows[0].blocked;
}

export async function updateManagedRoute(client, id, values) {
  const { rows } = await client.query(`UPDATE public.routes SET rte_name=$2,rte_difficulty=$3,rte_route_type=$4,
    rte_short_description=$5,rte_full_description=$6,rte_geographic_area=$7,rte_approximate_distance=$8,
    rte_estimated_duration=$9,rte_offroad_percentage=$10 WHERE rte_id=$1
    RETURNING ${managedFields}`, [id, values.name, values.difficulty, values.routeType, values.shortDescription,
      values.fullDescription, values.geographicArea, values.approximateDistanceKm, values.estimatedDurationMinutes, values.offroadPercentage]);
  return rows[0];
}

export async function routeHasRides(client, id) {
  const { rows } = await client.query("SELECT EXISTS(SELECT 1 FROM public.organized_rides WHERE ord_rte_id=$1) AS present", [id]);
  return rows[0].present;
}

export async function replaceRoutePoints(client, id, existing, points) {
  const retained = new Set(points.filter(point => point.id).map(point => point.id));
  await client.query("DELETE FROM public.route_points WHERE rpt_rte_id=$1 AND NOT (rpt_id = ANY($2::bigint[]))", [id, [...retained]]);
  const used = new Set([...existing.map(point => point.rpt_sort_order), ...points.map(point => point.sortOrder)]);
  let candidate = -2147483648;
  for (const row of existing.filter(item => retained.has(item.rpt_id))) {
    while (used.has(candidate)) candidate++;
    if (candidate > 2147483647) throw new Error("No temporary point positions available");
    await client.query("UPDATE public.route_points SET rpt_sort_order=$2,rpt_point_role='intermediate' WHERE rpt_id=$1", [row.rpt_id, candidate]);
    used.add(candidate++);
  }
  for (const point of points) {
    const values = [point.sortOrder,point.role,point.name ?? null,point.latitude,point.longitude,point.establishmentId];
    if (point.id) await client.query(`UPDATE public.route_points SET rpt_sort_order=$2,rpt_point_role=$3,rpt_name=$4,
      rpt_latitude=$5,rpt_longitude=$6,rpt_est_id=$7 WHERE rpt_id=$1`, [point.id,...values]);
    else await client.query(`INSERT INTO public.route_points (rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_name,rpt_latitude,rpt_longitude,rpt_est_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`, [id,...values]);
  }
}

export async function setRoutePublication(client, id, status) {
  const { rows } = await client.query(`UPDATE public.routes SET rte_publication_status=$2, rte_est_responsible_id=NULL
    WHERE rte_id=$1 RETURNING ${managedFields}`, [id, status]);
  return rows[0];
}
