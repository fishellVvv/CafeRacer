import { pool } from "../../db/pool.js";

export async function listActiveEstablishments() {
  const { rows } = await pool.query(`
    SELECT est_id, est_trade_name, est_address, est_latitude, est_longitude
    FROM public.establishments
    WHERE est_active = true
    ORDER BY lower(est_trade_name) ASC, est_id ASC
  `);

  return rows;
}
