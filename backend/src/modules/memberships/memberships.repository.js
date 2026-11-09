import { pool } from "../../db/pool.js";

export async function listConfirmedPeriods(userId, now) {
  const { rows } = await pool.query(`SELECT
      membership.mbr_id AS "membershipId",period.mpe_id AS id,period.mpe_plan AS plan,
      request.mrq_confirmed_at AS "confirmedAt",
      to_char(period.mpe_start_date,'YYYY-MM-DD') AS "startDate",
      to_char(period.mpe_end_date,'YYYY-MM-DD') AS "endDate"
    FROM public.membership_periods period
    JOIN public.memberships membership ON membership.mbr_id=period.mpe_mbr_id
    JOIN public.membership_requests request ON request.mrq_id=period.mpe_mrq_id
      AND request.mrq_usr_id=membership.mbr_usr_id
    WHERE membership.mbr_usr_id=$1 AND request.mrq_status='confirmed' AND request.mrq_confirmed_at<=$2
    ORDER BY period.mpe_start_date,period.mpe_id`, [userId, now]);
  return rows;
}

export async function findPendingMembershipRequest(userId) {
  const { rows: [row] } = await pool.query(`SELECT mrq_id,mrq_plan,mrq_status,mrq_requested_at,
      mrq_conditions_version,mrq_accepted_version,mrq_conditions_updated_at,mrq_accepted_at,
      mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_estimated_amount_eur,
      to_char(mrq_reference_date,'YYYY-MM-DD') AS mrq_reference_date,
      to_char(mrq_end_date,'YYYY-MM-DD') AS mrq_end_date
    FROM public.membership_requests WHERE mrq_usr_id=$1 AND mrq_status='pending'`, [userId]);
  return row;
}
