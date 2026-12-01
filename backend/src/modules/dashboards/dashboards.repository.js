import { pool } from "../../db/pool.js";
import { recordSummaryColumns, recordSource } from "../audit/audit.repository.js";
import { confirmedParkingCount } from "../parking/parkingAvailability.js";

export async function findEstablishmentDashboard(id) {
  return (await pool.query(`WITH reference AS MATERIALIZED (SELECT statement_timestamp() AS instant),
    activities AS MATERIALIZED (
      SELECT 'event'::text AS type,evt_id AS id,evt_title AS title,evt_starts_at AS starts_at,evt_publication_status AS status
      FROM public.events,reference WHERE evt_est_id=$1 AND NOT evt_cancelled AND evt_starts_at>instant
      UNION ALL
      SELECT 'ride',ord_id,ord_title,ord_starts_at,ord_publication_status
      FROM public.organized_rides,reference WHERE ord_est_id=$1 AND NOT ord_cancelled AND ord_starts_at>instant),
    blocks AS MATERIALIZED (SELECT pbl_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost FROM public.parking_blocks,reference
      WHERE pbl_est_id=$1 AND NOT pbl_cancelled AND pbl_starts_at>instant)
    SELECT est_id AS establishment_id,
      (SELECT count(*) FROM activities WHERE type='event') AS events,
      (SELECT count(*) FROM activities WHERE type='ride') AS rides,
      (SELECT count(*) FROM blocks) AS blocks,
      (SELECT count(*) FROM public.reservations r
        LEFT JOIN public.events e ON e.evt_id=r.rsv_evt_id
        LEFT JOIN public.organized_rides o ON o.ord_id=r.rsv_ord_id
        LEFT JOIN public.parking_blocks p ON p.pbl_id=r.rsv_pbl_id CROSS JOIN reference
        WHERE r.rsv_status='confirmed' AND COALESCE(e.evt_est_id,o.ord_est_id,p.pbl_est_id)=$1
          AND COALESCE(e.evt_starts_at,o.ord_starts_at,p.pbl_starts_at)>instant) AS reservations,
      (SELECT cac_balance FROM public.credit_accounts WHERE cac_est_id=$1) AS balance,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('type',type,'id',id::text,'title',title,
        'startsAt',to_char(starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'publicationStatus',status,'cancelled',false) ORDER BY starts_at,type,id)
        FROM (SELECT * FROM activities ORDER BY starts_at,type,id LIMIT 5) limited),'[]'::jsonb) AS activities,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id',pbl_id::text,
        'startsAt',to_char(pbl_starts_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'endsAt',to_char(pbl_ends_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'cancelled',false,
        'capacity',pbl_capacity,'creditCost',pbl_credit_cost,'availablePlaces',pbl_capacity - ${confirmedParkingCount("limited")})
        ORDER BY pbl_starts_at,pbl_id) FROM (SELECT * FROM blocks ORDER BY pbl_starts_at,pbl_id LIMIT 5) limited),'[]'::jsonb) AS parking
    FROM public.establishments WHERE est_id=$1`, [id])).rows[0] ?? null;
}

export async function findAdminDashboard() {
  return (await pool.query(`WITH pending AS MATERIALIZED (
      SELECT q.mrq_id,q.mrq_requested_at,q.mrq_plan,q.mrq_status,q.mrq_usr_id,u.usr_name,u.usr_last_name
      FROM public.membership_requests q JOIN public.users u ON u.usr_id=q.mrq_usr_id
      WHERE q.mrq_status='pending'),
    recent AS (SELECT ${recordSummaryColumns},r.orc_occurred_at AS sort_time ${recordSource}
      ORDER BY r.orc_occurred_at DESC,r.orc_id DESC LIMIT 5)
    SELECT (SELECT count(*) FROM public.establishments WHERE est_active) AS establishments,
      (SELECT count(*) FROM public.users WHERE usr_active) AS users,
      (SELECT count(*) FROM pending) AS requests,
      (SELECT count(*) FROM public.routes WHERE rte_publication_status='published') AS routes,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id',mrq_id::text,'plan',mrq_plan,'status',mrq_status,
        'requestedAt',to_char(mrq_requested_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'applicantId',mrq_usr_id::text,'applicantName',usr_name,'applicantLastName',usr_last_name)
        ORDER BY mrq_requested_at,mrq_id) FROM (SELECT * FROM pending ORDER BY mrq_requested_at,mrq_id LIMIT 5) limited),'[]'::jsonb) AS pending,
      COALESCE((SELECT jsonb_agg((to_jsonb(recent)-'sort_time') || jsonb_build_object('orc_id',orc_id::text,
        'orc_usr_responsible_id',orc_usr_responsible_id::text,'resource_id',resource_id::text)
        ORDER BY sort_time DESC,orc_id DESC) FROM recent),'[]'::jsonb) AS recent`)).rows[0];
}
