import { pool } from "../../db/pool.js";

const serviceOrder = "lower(stp.stp_name) ASC, esv.esv_name ASC NULLS LAST, esv.esv_id ASC";

export async function listAdministrativeEstablishments() {
  const { rows } = await pool.query(`SELECT est_id AS id,est_trade_name AS "tradeName",est_address AS address,est_active AS active
    FROM public.establishments ORDER BY lower(est_trade_name) ASC,est_id ASC`);
  return rows;
}

export async function listActiveEstablishments() {
  const { rows } = await pool.query(`
    WITH active_establishments AS (
      SELECT est_id, est_trade_name, est_address, est_latitude, est_longitude, est_description
      FROM public.establishments
      WHERE est_active = true
    ), services_by_establishment AS (
      SELECT esv.esv_est_id, jsonb_agg(jsonb_build_object(
        'esv_id', esv.esv_id::text,
        'stp_id', stp.stp_id::text,
        'stp_name', stp.stp_name,
        'esv_available', esv.esv_available
      ) ORDER BY ${serviceOrder}) AS services
      FROM active_establishments AS est
      JOIN public.establishment_services AS esv ON esv.esv_est_id = est.est_id
      JOIN public.service_types AS stp ON stp.stp_id = esv.esv_stp_id
      GROUP BY esv.esv_est_id
    )
    SELECT est.*, COALESCE(s.services, '[]'::jsonb) AS services
    FROM active_establishments AS est
    LEFT JOIN services_by_establishment AS s ON s.esv_est_id = est.est_id
    ORDER BY lower(est.est_trade_name) ASC, est.est_id ASC
  `);

  return rows;
}

export async function findEstablishment(id, activeOnly = false, client = pool) {
  const { rows } = await client.query(`
    SELECT est_id, est_trade_name, est_address, est_latitude, est_longitude,
           est_description, est_opening_hours, est_contact_phone,
           est_contact_email, est_operational_notices, est_active
    FROM public.establishments
    WHERE est_id = $1 AND ($2::boolean = false OR est_active = true)
  `, [id, activeOnly]);

  return rows[0];
}

export async function lockEstablishment(client, id) {
  const { rows: [row] } = await client.query(`SELECT est_id, est_trade_name, est_address, est_latitude, est_longitude,
    est_description, est_opening_hours, est_contact_phone, est_contact_email, est_operational_notices, est_active
    FROM public.establishments WHERE est_id=$1 FOR UPDATE`, [id]);
  return row;
}

export async function updateEstablishment(client, id, data) {
  await client.query(`UPDATE public.establishments SET est_trade_name=$2,est_address=$3,est_description=$4,
    est_latitude=$5,est_longitude=$6,est_opening_hours=$7,est_contact_phone=$8,
    est_contact_email=$9,est_operational_notices=$10 WHERE est_id=$1`,
  [id, data.tradeName, data.address, data.description, data.latitude, data.longitude,
    data.openingHours, data.contactPhone, data.contactEmail, data.operationalNotices]);
}

export async function updateOperationalInfo(client, id, data) {
  await client.query(`UPDATE public.establishments SET est_opening_hours=$2,est_contact_phone=$3,
    est_contact_email=$4,est_operational_notices=$5 WHERE est_id=$1`,
  [id, data.openingHours, data.contactPhone, data.contactEmail, data.operationalNotices]);
}

export async function updateServiceAvailability(client, establishmentId, serviceId, available) {
  await client.query(`UPDATE public.establishment_services SET esv_available=$3
    WHERE esv_est_id=$1 AND esv_id=$2`, [establishmentId, serviceId, available]);
}

export async function activateEstablishment(client, id) {
  await client.query("UPDATE public.establishments SET est_active=true WHERE est_id=$1", [id]);
}

export async function hasUnfinishedConfirmedReservations(client, id) {
  const { rows: [row] } = await client.query(`WITH instant AS (SELECT clock_timestamp() AS now)
    SELECT EXISTS (
      SELECT 1 FROM public.reservations r JOIN public.events e ON e.evt_id=r.rsv_evt_id, instant
        WHERE e.evt_est_id=$1 AND r.rsv_status='confirmed' AND e.evt_expected_end_at>instant.now
      UNION ALL
      SELECT 1 FROM public.reservations r JOIN public.organized_rides o ON o.ord_id=r.rsv_ord_id, instant
        WHERE o.ord_est_id=$1 AND r.rsv_status='confirmed' AND o.ord_expected_end_at>instant.now
      UNION ALL
      SELECT 1 FROM public.reservations r JOIN public.parking_blocks p ON p.pbl_id=r.rsv_pbl_id, instant
        WHERE p.pbl_est_id=$1 AND r.rsv_status='confirmed' AND p.pbl_ends_at>instant.now
    ) AS found`, [id]);
  return row.found;
}

export async function deactivateEstablishment(client, id) {
  await client.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [id]);
}

export async function listServiceTypes() {
  const { rows } = await pool.query(`SELECT stp_id AS id, stp_name AS name
    FROM public.service_types ORDER BY lower(stp_name) ASC, stp_id ASC`);
  return rows;
}

export async function listEstablishmentServices(id, client = pool) {
  const { rows } = await client.query(`
    SELECT esv.esv_id, esv.esv_name, esv.esv_description, esv.esv_available,
           stp.stp_id, stp.stp_name
    FROM public.establishment_services AS esv
    JOIN public.service_types AS stp ON stp.stp_id = esv.esv_stp_id
    WHERE esv.esv_est_id = $1
    ORDER BY ${serviceOrder}
  `, [id]);

  return rows;
}

export async function insertEstablishment(client, data) {
  const { rows: [row] } = await client.query(`INSERT INTO public.establishments
    (est_trade_name,est_address,est_active,est_description,est_latitude,est_longitude,
     est_opening_hours,est_contact_phone,est_contact_email,est_operational_notices)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING est_id`,
  [data.tradeName, data.address, data.active, data.description ?? null, data.latitude ?? null, data.longitude ?? null,
    data.openingHours ?? null, data.contactPhone ?? null, data.contactEmail ?? null, data.operationalNotices ?? null]);
  return row.est_id;
}

export async function insertInitialService(client, establishmentId, service) {
  const { rows: [row] } = await client.query(`INSERT INTO public.establishment_services
    (esv_est_id,esv_stp_id,esv_name,esv_description,esv_available)
    SELECT $1,stp_id,$3,$4,$5 FROM public.service_types WHERE stp_id=$2 RETURNING esv_id`,
  [establishmentId, service.typeId, service.name ?? null, service.description ?? null, service.available]);
  return row?.esv_id;
}

export async function findEstablishmentService(client, establishmentId, serviceId, lock = false) {
  const { rows: [row] } = await client.query(`SELECT esv.esv_id,esv.esv_name,esv.esv_description,esv.esv_available,
    stp.stp_id,stp.stp_name FROM public.establishment_services esv
    JOIN public.service_types stp ON stp.stp_id=esv.esv_stp_id
    WHERE esv.esv_est_id=$1 AND esv.esv_id=$2 ${lock ? "FOR UPDATE OF esv" : ""}`, [establishmentId, serviceId]);
  return row;
}

export async function updateEstablishmentService(client, establishmentId, serviceId, data) {
  const { rowCount } = await client.query(`UPDATE public.establishment_services SET esv_stp_id=stp.stp_id,
    esv_name=$4,esv_description=$5,esv_available=$6 FROM public.service_types stp
    WHERE esv_est_id=$1 AND esv_id=$2 AND stp.stp_id=$3`,
  [establishmentId, serviceId, data.typeId, data.name, data.description, data.available]);
  return rowCount === 1;
}
