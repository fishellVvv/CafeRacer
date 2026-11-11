import { pool } from "../../db/pool.js";

export async function findCreditRecipient(client, email) {
  const { rows: [row] } = await client.query(`SELECT usr_id AS id,usr_name AS name,usr_last_name AS "lastName"
    FROM public.users WHERE lower(btrim(usr_email))=lower(btrim($1::text))`, [email]);
  return row;
}

export async function lockTransferAccounts(client, establishmentId, recipientId) {
  const { rows } = await client.query(`SELECT cac_id,cac_balance,cac_usr_id,cac_est_id FROM public.credit_accounts
    WHERE cac_est_id=$1 OR cac_usr_id=$2 ORDER BY cac_id ASC FOR NO KEY UPDATE`, [establishmentId, recipientId]);
  return rows;
}

export async function findPromotionalTransfer(client, operationId) {
  const { rows } = await client.query(`SELECT movement.*,account.cac_usr_id,account.cac_est_id
    FROM public.credit_movements movement JOIN public.credit_accounts account ON account.cac_id=movement.cmv_cac_id
    WHERE cmv_transfer_operation_id=$1 ORDER BY cmv_direction`, [operationId]);
  return rows;
}

export async function insertTransferMovement(client, { accountId, actorId, operationId, direction, amount, concept, balanceAfter, now }) {
  const { rows: [row] } = await client.query(`INSERT INTO public.credit_movements
    (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_amount,cmv_balance_after,
     cmv_concept,cmv_origin,cmv_usr_responsible_id,cmv_transfer_operation_id)
    VALUES ($1,$2,'promotional_transfer',$3,$4,$5,$6,'human',$7,$8) RETURNING *`,
  [accountId, now, direction, amount, balanceAfter, concept, actorId, operationId]);
  return row;
}

export async function listMembershipAllocationMonths(now, currentMonth) {
  const { rows } = await pool.query(`SELECT DISTINCT membership.mbr_usr_id AS "userId",
      to_char(covered.month,'YYYY-MM-DD') AS month
    FROM public.membership_periods period
    JOIN public.memberships membership ON membership.mbr_id=period.mpe_mbr_id
    JOIN public.membership_requests request ON request.mrq_id=period.mpe_mrq_id
      AND request.mrq_usr_id=membership.mbr_usr_id
    CROSS JOIN LATERAL generate_series(date_trunc('month',period.mpe_start_date::timestamp),
      LEAST(date_trunc('month',(period.mpe_end_date-1)::timestamp),$2::date::timestamp),
      interval '1 month') AS covered(month)
    WHERE request.mrq_status='confirmed' AND request.mrq_confirmed_at<=$1
    ORDER BY "userId",month`, [now, currentMonth]);
  return rows;
}

export async function lockPersonalCreditAccount(client, userId) {
  const { rows: [row] } = await client.query(`SELECT cac_id,cac_balance FROM public.credit_accounts
    WHERE cac_usr_id=$1 FOR NO KEY UPDATE`, [userId]);
  return row;
}

export async function lockCreditReservation(client, reservationId) {
  const { rows: [row] } = await client.query(`SELECT rsv_usr_id,rsv_status,rsv_credits_spent,rsv_usr_cancelled_by_id FROM public.reservations
    WHERE rsv_id=$1 FOR NO KEY UPDATE`, [reservationId]);
  return row;
}

export async function insertReservationConsumption(client, { accountId, userId, reservationId, amount, balanceAfter }) {
  const { rows: [row] } = await client.query(`INSERT INTO public.credit_movements
    (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_amount,cmv_balance_after,
     cmv_concept,cmv_origin,cmv_usr_responsible_id,cmv_rsv_id)
    VALUES ($1,clock_timestamp(),'reservation_consumption','debit',$2,$3,'Consumo de reserva','human',$4,$5) RETURNING *`,
  [accountId, amount, balanceAfter, userId, reservationId]);
  return row;
}

export async function findReservationConsumption(client, reservationId) {
  const { rows: [row] } = await client.query(`SELECT cmv_id,cmv_cac_id,cmv_amount FROM public.credit_movements
    WHERE cmv_rsv_id=$1 AND cmv_operation_type='reservation_consumption'`, [reservationId]);
  return row;
}

export async function insertReservationRefund(client, { accountId, actorId, reservationId, consumptionId, amount, balanceAfter }) {
  const { rows: [row] } = await client.query(`INSERT INTO public.credit_movements
    (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_amount,cmv_balance_after,
     cmv_concept,cmv_origin,cmv_usr_responsible_id,cmv_rsv_id,cmv_cmv_original_consumption_id)
    VALUES ($1,clock_timestamp(),'reservation_refund','credit',$2,$3,'Devolución de reserva',$4,$5,$6,$7) RETURNING *`,
  [accountId, amount, balanceAfter, actorId == null ? "system" : "human", actorId, reservationId, consumptionId]);
  return row;
}

export async function sumMembershipAllocations(client, accountId, month) {
  const { rows: [row] } = await client.query(`SELECT COALESCE(sum(cmv_amount),0)::text AS assigned
    FROM public.credit_movements WHERE cmv_cac_id=$1 AND cmv_allocation_month=$2
      AND cmv_operation_type='membership_allocation' AND cmv_direction='credit'`, [accountId, month]);
  return row.assigned;
}

export async function changeCreditBalance(client, accountId, amount) {
  const { rows: [row] } = await client.query(`UPDATE public.credit_accounts SET cac_balance=cac_balance+$2
    WHERE cac_id=$1 RETURNING cac_balance`, [accountId, amount]);
  return row.cac_balance;
}

export async function lockEstablishmentCreditAccount(client, establishmentId) {
  const { rows: [row] } = await client.query(`SELECT cac_id,cac_balance FROM public.credit_accounts
    WHERE cac_est_id=$1 FOR NO KEY UPDATE`, [establishmentId]);
  return row;
}

export async function insertAdministrativeCreditMovement(client, { accountId, actorId, increase, amount, balanceAfter, reasonType, comment }) {
  const { rows: [row] } = await client.query(`INSERT INTO public.credit_movements
    (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_amount,cmv_balance_after,
     cmv_concept,cmv_origin,cmv_usr_responsible_id,cmv_reason_type,cmv_comment)
    VALUES ($1,clock_timestamp(),$2,$3,$4,$5,$6,'human',$7,$8,$9) RETURNING *`,
  [accountId, increase ? "admin_increase" : "admin_decrease", increase ? "credit" : "debit", amount,
    balanceAfter, increase ? "Incremento administrativo" : "Reducción administrativa", actorId, reasonType, comment]);
  return row;
}

export async function insertMembershipAllocation(client, { accountId, periodId, month, amount, balanceAfter, actorId, now }) {
  await client.query(`INSERT INTO public.credit_movements
    (cmv_cac_id,cmv_occurred_at,cmv_operation_type,cmv_direction,cmv_amount,cmv_balance_after,
     cmv_concept,cmv_origin,cmv_usr_responsible_id,cmv_mpe_id,cmv_allocation_month)
    VALUES ($1,$2,'membership_allocation','credit',$3,$4,'Asignación por membresía',$5,$6,$7,$8)`,
  [accountId, now, amount, balanceAfter, actorId == null ? "system" : "human", actorId ?? null, periodId, month]);
}

export async function insertUserCreditAccount(client, userId) {
  await client.query(`
    INSERT INTO public.credit_accounts (cac_usr_id, cac_balance)
    VALUES ($1, 0)
  `, [userId]);
}

export async function insertEstablishmentCreditAccount(client, establishmentId) {
  await client.query("INSERT INTO public.credit_accounts (cac_est_id,cac_balance) VALUES ($1,0)", [establishmentId]);
}

export async function findPersonalCreditAccount(userId) {
  const { rows: [row] } = await pool.query(`SELECT cac_id,cac_balance FROM public.credit_accounts
    WHERE cac_usr_id=$1`, [userId]);
  return row;
}

export async function findEstablishmentCreditAccount(establishmentId) {
  const { rows: [row] } = await pool.query(`SELECT cac_id,cac_balance FROM public.credit_accounts
    WHERE cac_est_id=$1`, [establishmentId]);
  return row;
}

export async function listCreditMovements(accountId, { page, pageSize }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  const { rows } = await pool.query(`SELECT
      movement.cmv_id,movement.cmv_occurred_at,movement.cmv_operation_type,movement.cmv_direction,
      movement.cmv_amount,movement.cmv_balance_after,movement.cmv_concept,movement.cmv_origin,
      movement.cmv_reason_type,movement.cmv_comment,movement.cmv_mpe_id,
      to_char(movement.cmv_allocation_month,'YYYY-MM-DD') AS cmv_allocation_month,
      movement.cmv_rsv_id,movement.cmv_cmv_original_consumption_id,movement.cmv_transfer_operation_id,
      COALESCE(account.cac_est_id,counterpart_account.cac_est_id) AS establishment_id,
      COALESCE(account.cac_usr_id,counterpart_account.cac_usr_id) AS recipient_id
    FROM public.credit_movements movement
    JOIN public.credit_accounts account ON account.cac_id=movement.cmv_cac_id
    LEFT JOIN public.credit_movements counterpart
      ON movement.cmv_transfer_operation_id=counterpart.cmv_transfer_operation_id
      AND movement.cmv_direction<>counterpart.cmv_direction
    LEFT JOIN public.credit_accounts counterpart_account ON counterpart_account.cac_id=counterpart.cmv_cac_id
    WHERE movement.cmv_cac_id=$1
    ORDER BY movement.cmv_occurred_at DESC,movement.cmv_id DESC LIMIT $2 OFFSET $3`,
  [accountId, pageSize + 1, offset]);
  return rows;
}
