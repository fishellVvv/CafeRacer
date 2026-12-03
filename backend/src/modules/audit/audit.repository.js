import { pool } from "../../db/pool.js";

const resourceColumns = Object.freeze({
  user: "r.orc_usr_id",
  membership: "r.orc_mbr_id",
  establishment: "r.orc_est_id",
  route: "r.orc_rte_id",
  event: "r.orc_evt_id",
  ride: "r.orc_ord_id",
  parking: "r.orc_pbl_id",
  merchandise: "r.orc_mpr_id",
  reservation: "r.orc_rsv_id",
  creditMovement: "r.orc_cmv_id",
});
export const operationRecordResourceTypes = Object.keys(resourceColumns);
const resourceCases = Object.entries(resourceColumns).map(([type, column]) => `WHEN ${column} IS NOT NULL THEN '${type}'`).join("\n    ");

export const recordSummaryColumns = `r.orc_id,
  to_char(r.orc_occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS occurred_at,
  r.orc_operation_type,r.orc_origin,r.orc_usr_responsible_id,r.orc_system_origin,u.usr_name,u.usr_last_name,
  CASE ${resourceCases} END AS resource_type,
  COALESCE(${Object.values(resourceColumns).join(",")}) AS resource_id`;
export const recordSource = `FROM public.operation_records r
  LEFT JOIN public.users u ON u.usr_id=r.orc_usr_responsible_id`;

const priorDays = { today: 0, last7: 6, last30: 29 };
const madridToday = "(statement_timestamp() AT TIME ZONE 'Europe/Madrid')::date";
const localMidnight = date => `((${date})::timestamp AT TIME ZONE 'Europe/Madrid')`;

export async function listOperationRecordRows({ page, pageSize, responsible, operationType, resourceType, period, from, to }) {
  const offset = (BigInt(page - 1) * BigInt(pageSize)).toString();
  const params = [pageSize + 1, offset];
  const filters = [];
  if (responsible !== undefined) {
    filters.push(`strpos(lower(u.usr_name || ' ' || u.usr_last_name), lower($${params.push(responsible)}::text)) > 0`);
  }
  if (operationType !== undefined) filters.push(`r.orc_operation_type = $${params.push(operationType)}`);
  if (Object.hasOwn(resourceColumns, resourceType)) filters.push(`${resourceColumns[resourceType]} IS NOT NULL`);
  if (period !== undefined) {
    filters.push(`r.orc_occurred_at >= ${localMidnight(`${madridToday} - $${params.push(priorDays[period])}::int`)}`,
      `r.orc_occurred_at < ${localMidnight(`${madridToday} + 1`)}`);
  } else {
    if (from !== undefined) filters.push(`r.orc_occurred_at >= ${localMidnight(`$${params.push(from)}::date`)}`);
    if (to !== undefined) filters.push(`r.orc_occurred_at < ${localMidnight(`$${params.push(to)}::date + 1`)}`);
  }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  return (await pool.query(`SELECT ${recordSummaryColumns} ${recordSource}
    ${where}
    ORDER BY r.orc_occurred_at DESC,r.orc_id DESC LIMIT $1 OFFSET $2`, params)).rows;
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
