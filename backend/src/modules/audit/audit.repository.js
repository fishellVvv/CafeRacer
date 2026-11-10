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
