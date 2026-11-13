import { pool } from "../../db/pool.js";

export const recordSummaryColumns = `r.orc_id,
  to_char(r.orc_occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS occurred_at,
  r.orc_operation_type,r.orc_origin,r.orc_usr_responsible_id,r.orc_system_origin,u.usr_name,u.usr_last_name,
  CASE WHEN r.orc_usr_id IS NOT NULL THEN 'user'
    WHEN r.orc_mbr_id IS NOT NULL THEN 'membership'
    WHEN r.orc_est_id IS NOT NULL THEN 'establishment'
    WHEN r.orc_rte_id IS NOT NULL THEN 'route'
    WHEN r.orc_evt_id IS NOT NULL THEN 'event'
    WHEN r.orc_ord_id IS NOT NULL THEN 'ride'
    WHEN r.orc_pbl_id IS NOT NULL THEN 'parking'
    WHEN r.orc_mpr_id IS NOT NULL THEN 'merchandise'
    WHEN r.orc_rsv_id IS NOT NULL THEN 'reservation'
    WHEN r.orc_cmv_id IS NOT NULL THEN 'creditMovement' END AS resource_type,
  COALESCE(r.orc_usr_id,r.orc_mbr_id,r.orc_est_id,r.orc_rte_id,r.orc_evt_id,r.orc_ord_id,
    r.orc_pbl_id,r.orc_mpr_id,r.orc_rsv_id,r.orc_cmv_id) AS resource_id`;
export const recordSource = `FROM public.operation_records r
  LEFT JOIN public.users u ON u.usr_id=r.orc_usr_responsible_id`;

export async function listOperationRecordRows({ page, pageSize }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  return (await pool.query(`SELECT ${recordSummaryColumns} ${recordSource}
    ORDER BY r.orc_occurred_at DESC,r.orc_id DESC LIMIT $1 OFFSET $2`, [pageSize + 1, offset])).rows;
}

export async function findOperationRecord(id) {
  return (await pool.query(`SELECT ${recordSummaryColumns},r.orc_change_summary,r.orc_previous_values,r.orc_new_values
    ${recordSource} WHERE r.orc_id=$1`, [id])).rows[0] ?? null;
}

export async function insertUserOperation(client, { actorId, userId, operationType, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_usr_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [operationType, actorId, userId, JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertMembershipOperation(client, { actorId, membershipId, periodId, now }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_mbr_id,orc_change_summary,orc_new_values)
    VALUES ($1,'confirm_membership','human',$2,$3,'Confirmación de membresía',$4::jsonb)`,
  [now, actorId, membershipId, JSON.stringify({ periodId })]);
}

export async function insertCreditOperation(client, { actorId, movementId, operationType, now }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_cmv_id)
    VALUES ($1,$2,'human',$3,$4)`,
  [now, operationType, actorId, movementId]);
}

export async function insertParkingOperation(client, { actorId, blockId, operationType, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_pbl_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [operationType, actorId, blockId, previousValues === null ? null : JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertEstablishmentOperation(client, { actorId, establishmentId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id)
    VALUES (clock_timestamp(),'create','human',$1,$2)`, [actorId, establishmentId]);
}

export async function insertEstablishmentUpdate(client, { actorId, establishmentId, previousValues, newValues, changeSummary = null }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id,orc_previous_values,orc_new_values,orc_change_summary)
    VALUES (clock_timestamp(),'update','human',$1,$2,$3::jsonb,$4::jsonb,$5)`,
  [actorId, establishmentId, previousValues === null ? null : JSON.stringify(previousValues),
    newValues === null ? null : JSON.stringify(newValues), changeSummary]);
}

export async function insertEstablishmentActivation(client, { actorId, establishmentId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'activate','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, establishmentId, JSON.stringify({ active: false }), JSON.stringify({ active: true })]);
}

export async function insertEstablishmentDeactivation(client, { actorId, establishmentId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_est_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'deactivate','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, establishmentId, JSON.stringify({ active: true }), JSON.stringify({ active: false })]);
}

export async function insertRouteCreation(client, { actorId, routeId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_rte_id)
    VALUES (clock_timestamp(),'create','human',$1,$2)`, [actorId, routeId]);
}

export async function insertRouteUpdate(client, { actorId, routeId, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_rte_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'update','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, routeId, JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertRoutePublication(client, { actorId, routeId, operationType, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_rte_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [operationType, actorId, routeId, JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertEventOperation(client, { actorId, eventId, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_evt_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [previousValues === null ? "create" : "update", actorId, eventId,
    previousValues === null ? null : JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertRideCreation(client, { actorId, rideId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_ord_id)
    VALUES (clock_timestamp(),'create','human',$1,$2)`, [actorId, rideId]);
}

export async function insertRideUpdate(client, { actorId, rideId, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_ord_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'update','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, rideId, JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertActivityPublication(client, { actorId, resourceId, type, action, previousStatus, newStatus }) {
  const column = type === "event" ? "orc_evt_id" : "orc_ord_id";
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,${column},orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [action, actorId, resourceId, JSON.stringify({ publicationStatus: previousStatus }), JSON.stringify({ publicationStatus: newStatus })]);
}

export async function insertEventCancellation(client, { actorId, eventId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_evt_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'cancel','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, eventId, JSON.stringify({ cancelled: false }), JSON.stringify({ cancelled: true })]);
}

export async function insertRideCancellation(client, { actorId, rideId }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_ord_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'cancel','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, rideId, JSON.stringify({ cancelled: false }), JSON.stringify({ cancelled: true })]);
}

export async function insertMerchandiseOperation(client, { actorId, productId, previousValues, newValues }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_mpr_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [previousValues === null ? "create" : "update", actorId, productId, previousValues === null ? null : JSON.stringify(previousValues), JSON.stringify(newValues)]);
}

export async function insertMerchandisePublication(client, { actorId, productId, action, previousStatus, newStatus }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_mpr_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),$1,'human',$2,$3,$4::jsonb,$5::jsonb)`,
  [action, actorId, productId, JSON.stringify({ publicationStatus: previousStatus }), JSON.stringify({ publicationStatus: newStatus })]);
}

export async function insertReservationCancellation(client, { actorId, reservationId, reason }) {
  await client.query(`INSERT INTO public.operation_records
    (orc_occurred_at,orc_operation_type,orc_origin,orc_usr_responsible_id,orc_rsv_id,orc_previous_values,orc_new_values)
    VALUES (clock_timestamp(),'cancel','human',$1,$2,$3::jsonb,$4::jsonb)`,
  [actorId, reservationId, JSON.stringify({ status: "confirmed" }), JSON.stringify({ status: "cancelled", reason })]);
}
