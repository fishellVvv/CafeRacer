import { pool } from "../../db/pool.js";

export async function listConfirmedPeriods(userId, now, connection = pool) {
  return listConfirmedPeriodsForUsers([userId], now, connection);
}

export async function listConfirmedPeriodsForUsers(userIds, now, connection = pool) {
  const { rows } = await connection.query(`SELECT
      membership.mbr_usr_id AS "userId",
      membership.mbr_id AS "membershipId",period.mpe_id AS id,period.mpe_plan AS plan,
      request.mrq_confirmed_at AS "confirmedAt",
      to_char(period.mpe_start_date,'YYYY-MM-DD') AS "startDate",
      to_char(period.mpe_end_date,'YYYY-MM-DD') AS "endDate"
    FROM public.membership_periods period
    JOIN public.memberships membership ON membership.mbr_id=period.mpe_mbr_id
    JOIN public.membership_requests request ON request.mrq_id=period.mpe_mrq_id
      AND request.mrq_usr_id=membership.mbr_usr_id
    WHERE membership.mbr_usr_id=ANY($1::bigint[]) AND request.mrq_status='confirmed' AND request.mrq_confirmed_at<=$2
    ORDER BY period.mpe_start_date,period.mpe_id`, [userIds, now]);
  return rows;
}

const pendingRequestColumns = `mrq_id,mrq_plan,mrq_status,mrq_requested_at,
      mrq_conditions_version,mrq_accepted_version,mrq_conditions_updated_at,mrq_accepted_at,
      mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_estimated_amount_eur,
      to_char(mrq_reference_date,'YYYY-MM-DD') AS mrq_reference_date,
      to_char(mrq_end_date,'YYYY-MM-DD') AS mrq_end_date`;

export async function listPendingMembershipRequests({ page, pageSize }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  const { rows } = await pool.query(`SELECT ${pendingRequestColumns},
      usr_id,usr_name,usr_last_name,usr_email
    FROM public.membership_requests JOIN public.users ON usr_id=mrq_usr_id
    WHERE mrq_status='pending'
    ORDER BY mrq_requested_at,mrq_id LIMIT $1 OFFSET $2`, [pageSize + 1, offset]);
  return rows;
}

export async function findPendingMembershipRequest(userId, connection = pool) {
  const { rows: [row] } = await connection.query(`SELECT ${pendingRequestColumns}
    FROM public.membership_requests WHERE mrq_usr_id=$1 AND mrq_status='pending'`, [userId]);
  return row;
}

export async function lockMembershipUser(client, context) {
  const { rows: [row] } = await client.query(`SELECT usr_id FROM public.users
    WHERE usr_id=$1 AND usr_active=true
      AND usr_administrative_role IS NOT DISTINCT FROM $2::text
      AND usr_est_managed_id IS NOT DISTINCT FROM $3::bigint FOR UPDATE`,
  [context.id, context.administrativeRole, context.managedEstablishmentId]);
  return row;
}

export async function insertMembershipRequest(client, userId, quote, now) {
  const { rows: [row] } = await client.query(`INSERT INTO public.membership_requests
      (mrq_usr_id,mrq_plan,mrq_status,mrq_requested_at,mrq_accepted_at,mrq_conditions_version,mrq_accepted_version,
       mrq_plan_months,mrq_plan_price_eur,mrq_monthly_price_eur,mrq_reference_date,mrq_end_date,mrq_estimated_amount_eur)
    VALUES ($1,$2,'pending',$3,$3,1,1,$4,$5,$6,$7,$8,$9) RETURNING ${pendingRequestColumns}`,
  [userId, quote.plan, now, quote.months, quote.totalPriceEur, quote.monthlyPriceEur, quote.referenceDate, quote.endDate, quote.estimatedAmountEur]);
  return row;
}

export async function lockMembershipRequest(client, userId, id) {
  const { rows: [row] } = await client.query(`SELECT mrq_status,mrq_conditions_version FROM public.membership_requests
    WHERE mrq_usr_id=$1 AND mrq_id=$2 FOR UPDATE`, [userId, id]);
  return row;
}

export async function findMembershipApplicant(client, id) {
  const { rows: [row] } = await client.query("SELECT mrq_usr_id FROM public.membership_requests WHERE mrq_id=$1", [id]);
  return row?.mrq_usr_id;
}

export async function lockConfirmationUsers(client, actorId, applicantId) {
  const { rows } = await client.query(`SELECT usr_id,usr_active,usr_administrative_role,usr_est_managed_id
    FROM public.users WHERE usr_id=ANY($1::bigint[]) ORDER BY usr_id FOR NO KEY UPDATE`, [[actorId, applicantId]]);
  return rows;
}

export async function lockMembershipConfirmation(client, id) {
  const { rows: [row] } = await client.query(`SELECT ${pendingRequestColumns},mrq_usr_id
    FROM public.membership_requests WHERE mrq_id=$1 FOR NO KEY UPDATE`, [id]);
  return row;
}

export async function findMembership(client, userId) {
  const { rows: [row] } = await client.query("SELECT mbr_id FROM public.memberships WHERE mbr_usr_id=$1", [userId]);
  return row?.mbr_id;
}

export async function insertMembership(client, userId) {
  const { rows: [row] } = await client.query("INSERT INTO public.memberships(mbr_usr_id) VALUES ($1) RETURNING mbr_id", [userId]);
  return row.mbr_id;
}

export async function markMembershipConfirmed(client, id, actorId, now, amount) {
  await client.query(`UPDATE public.membership_requests SET mrq_status='confirmed',mrq_confirmed_at=$3,
    mrq_usr_confirmed_by_id=$2,mrq_confirmed_amount_eur=$4 WHERE mrq_id=$1`, [id, actorId, now, amount]);
}

export async function insertMembershipPeriod(client, membershipId, requestId, plan, { startDate, endDate }) {
  const { rows: [row] } = await client.query(`INSERT INTO public.membership_periods
    (mpe_mbr_id,mpe_mrq_id,mpe_plan,mpe_start_date,mpe_end_date) VALUES ($1,$2,$3,$4,$5) RETURNING mpe_id`,
  [membershipId, requestId, plan, startDate, endDate]);
  return row.mpe_id;
}

export async function updatePendingMembershipRequest(client, userId, id, version, quote, now) {
  const { rows: [row] } = await client.query(`UPDATE public.membership_requests SET
      mrq_plan=$5,mrq_plan_months=$6,mrq_plan_price_eur=$7,mrq_monthly_price_eur=$8,
      mrq_reference_date=$9,mrq_end_date=$10,mrq_estimated_amount_eur=$11,
      mrq_conditions_version=mrq_conditions_version+1,mrq_accepted_version=mrq_conditions_version+1,
      mrq_conditions_updated_at=$4,mrq_accepted_at=$4
    WHERE mrq_id=$1 AND mrq_usr_id=$2 AND mrq_status='pending' AND mrq_conditions_version=$3
    RETURNING ${pendingRequestColumns}`,
  [id, userId, version, now, quote.plan, quote.months, quote.totalPriceEur, quote.monthlyPriceEur, quote.referenceDate, quote.endDate, quote.estimatedAmountEur]);
  return row;
}
