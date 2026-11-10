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

export async function listRoutePoints(id) {
  const { rows } = await pool.query(`SELECT rpt_id, rpt_sort_order, rpt_point_role, rpt_name,
    rpt_latitude, rpt_longitude, rpt_est_id FROM public.route_points
    WHERE rpt_rte_id = $1 ORDER BY rpt_sort_order`, [id]);
  return rows;
}
