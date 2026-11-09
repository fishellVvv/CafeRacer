import { pool } from "../../db/pool.js";

export async function insertUserCreditAccount(client, userId) {
  await client.query(`
    INSERT INTO public.credit_accounts (cac_usr_id, cac_balance)
    VALUES ($1, 0)
  `, [userId]);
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
