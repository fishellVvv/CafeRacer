import { pool } from "../../db/pool.js";
import { routeSummaryFields } from "../routes/routes.repository.js";

export async function listUpcomingActivities(type) {
  const { rows } = await pool.query(`
    SELECT * FROM (
      SELECT 'event'::text AS type, e.evt_id AS id, e.evt_title AS title,
        e.evt_est_id AS establishment_id, s.est_trade_name AS establishment_name,
        e.evt_starts_at AS starts_at, e.evt_expected_end_at AS expected_end_at, e.evt_cancelled AS cancelled
      FROM public.events AS e
      JOIN public.establishments AS s ON s.est_id = e.evt_est_id
      WHERE e.evt_publication_status = 'published' AND e.evt_expected_end_at > statement_timestamp()
        AND $1 IN ('all', 'events')
      UNION ALL
      SELECT 'ride'::text AS type, r.ord_id AS id, r.ord_title AS title,
        r.ord_est_id AS establishment_id, s.est_trade_name AS establishment_name,
        r.ord_starts_at AS starts_at, r.ord_expected_end_at AS expected_end_at, r.ord_cancelled AS cancelled
      FROM public.organized_rides AS r
      JOIN public.establishments AS s ON s.est_id = r.ord_est_id
      WHERE r.ord_publication_status = 'published' AND r.ord_expected_end_at > statement_timestamp()
        AND $1 IN ('all', 'rides')
    ) AS activities
    ORDER BY starts_at ASC, type ASC, id ASC
  `, [type]);
  return rows;
}

export async function findPublishedEvent(id) {
  const { rows } = await pool.query(`
    SELECT 'event'::text AS type, e.evt_id AS id, e.evt_title AS title,
      e.evt_est_id AS establishment_id, s.est_trade_name AS establishment_name,
      e.evt_starts_at AS starts_at, e.evt_expected_end_at AS expected_end_at, e.evt_cancelled AS cancelled,
      e.evt_description AS description, e.evt_access_mode AS access_mode, e.evt_capacity AS capacity,
      e.evt_credit_cost AS credit_cost, e.evt_registration_starts_at AS registration_starts_at,
      e.evt_registration_ends_at AS registration_ends_at,
      CASE WHEN e.evt_capacity IS NULL THEN NULL ELSE e.evt_capacity -
        (SELECT count(*)::integer FROM public.reservations WHERE rsv_evt_id=e.evt_id AND rsv_status='confirmed')
      END AS available_places
    FROM public.events AS e JOIN public.establishments AS s ON s.est_id=e.evt_est_id
    WHERE e.evt_id=$1 AND e.evt_publication_status='published'
  `, [id]);
  return rows[0];
}

export async function findPublishedRide(id) {
  const { rows } = await pool.query(`
    SELECT 'ride'::text AS type, o.ord_id AS id, o.ord_title AS title,
      o.ord_est_id AS establishment_id, s.est_trade_name AS establishment_name,
      o.ord_starts_at AS starts_at, o.ord_expected_end_at AS expected_end_at, o.ord_cancelled AS cancelled,
      o.ord_description AS description, o.ord_participation_conditions AS participation_conditions,
      o.ord_meeting_point AS meeting_point, o.ord_capacity AS capacity, o.ord_credit_cost AS credit_cost,
      o.ord_registration_starts_at AS registration_starts_at, o.ord_registration_ends_at AS registration_ends_at,
      o.ord_capacity - (SELECT count(*)::integer FROM public.reservations
        WHERE rsv_ord_id=o.ord_id AND rsv_status='confirmed') AS available_places,
      ${routeSummaryFields}, rte_full_description
    FROM public.organized_rides AS o
    JOIN public.establishments AS s ON s.est_id=o.ord_est_id
    JOIN public.routes AS r ON r.rte_id=o.ord_rte_id
    WHERE o.ord_id=$1 AND o.ord_publication_status='published'
  `, [id]);
  return rows[0];
}
