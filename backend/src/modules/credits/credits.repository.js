import { pool } from "../../db/pool.js";

export async function insertUserCreditAccount(client, userId) {
  await client.query(`
    INSERT INTO public.credit_accounts (cac_usr_id, cac_balance)
    VALUES ($1, 0)
  `, [userId]);
}

export async function findPersonalCreditAccount(userId) {
  const { rows: [row] } = await pool.query(`SELECT cac_balance FROM public.credit_accounts
    WHERE cac_usr_id=$1`, [userId]);
  return row;
}
