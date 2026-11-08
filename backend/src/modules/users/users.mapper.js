export function toAccountProfile(row) {
  return { id: row.usr_id, name: row.usr_name, lastName: row.usr_last_name,
    phone: row.usr_phone, email: row.usr_email };
}

export function toAdminUser(row) {
  return { ...toAccountProfile(row), active: row.usr_active,
    administrativeRole: row.usr_administrative_role, managedEstablishmentId: row.usr_est_managed_id };
}
