import { pool } from "../../db/pool.js";

export async function listAdministrativeEstablishments() {
  const { rows } = await pool.query(`SELECT est_id AS id,est_trade_name AS "tradeName",est_address AS address,est_active AS active
    FROM public.establishments ORDER BY lower(est_trade_name) ASC,est_id ASC`);
  return rows;
}

export async function listActiveEstablishments() {
  const { rows } = await pool.query(`
    SELECT est_id, est_trade_name, est_address, est_latitude, est_longitude
    FROM public.establishments
    WHERE est_active = true
    ORDER BY lower(est_trade_name) ASC, est_id ASC
  `);

  return rows;
}

export async function findActiveEstablishment(id) {
  const { rows } = await pool.query(`
    SELECT est_id, est_trade_name, est_address, est_latitude, est_longitude,
           est_description, est_opening_hours, est_contact_phone,
           est_contact_email, est_operational_notices
    FROM public.establishments
    WHERE est_id = $1 AND est_active = true
  `, [id]);

  return rows[0];
}

export async function listEstablishmentServices(id) {
  const { rows } = await pool.query(`
    SELECT esv.esv_id, esv.esv_name, esv.esv_description, esv.esv_available,
           stp.stp_id, stp.stp_name
    FROM public.establishment_services AS esv
    JOIN public.service_types AS stp ON stp.stp_id = esv.esv_stp_id
    WHERE esv.esv_est_id = $1
    ORDER BY lower(stp.stp_name) ASC, esv.esv_name ASC NULLS LAST, esv.esv_id ASC
  `, [id]);

  return rows;
}
