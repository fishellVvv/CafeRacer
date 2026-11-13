export function toOperationRecordSummary(row) {
  return {
    id: row.orc_id,
    occurredAt: row.occurred_at,
    operationType: row.orc_operation_type,
    origin: row.orc_origin,
    responsibleUser: row.orc_origin === "human"
      ? { id: row.orc_usr_responsible_id, name: row.usr_name, lastName: row.usr_last_name } : null,
    systemOrigin: row.orc_system_origin,
    resource: { type: row.resource_type, id: row.resource_id },
  };
}

export function toOperationRecordDetail(row) {
  return { ...toOperationRecordSummary(row), changeSummary: row.orc_change_summary,
    previousValues: row.orc_previous_values, newValues: row.orc_new_values };
}
