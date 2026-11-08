export function toAccountProfile(row) {
  return { id: row.usr_id, name: row.usr_name, lastName: row.usr_last_name,
    phone: row.usr_phone, email: row.usr_email };
}
