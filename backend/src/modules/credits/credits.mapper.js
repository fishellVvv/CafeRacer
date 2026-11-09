export function toCreditMovement(row) {
  const adjustment = ["admin_increase", "admin_decrease"].includes(row.cmv_operation_type);
  const transfer = row.cmv_operation_type === "promotional_transfer";
  return { id: row.cmv_id, occurredAt: row.cmv_occurred_at.toISOString(),
    operationType: row.cmv_operation_type, direction: row.cmv_direction,
    amount: row.cmv_amount, balanceAfter: row.cmv_balance_after, concept: row.cmv_concept,
    origin: row.cmv_origin, reasonType: row.cmv_reason_type, comment: row.cmv_comment,
    details: adjustment ? null : {
      membershipPeriodId: row.cmv_mpe_id, allocationMonth: row.cmv_allocation_month,
      reservationId: row.cmv_rsv_id, originalConsumptionId: row.cmv_cmv_original_consumption_id,
      transferOperationId: row.cmv_transfer_operation_id,
      establishmentId: transfer ? row.establishment_id : null, recipientId: transfer ? row.recipient_id : null,
    } };
}
