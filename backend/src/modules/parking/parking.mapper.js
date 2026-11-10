export function toParkingBlock(row) {
  return { id: row.pbl_id, establishmentId: row.pbl_est_id,
    startsAt: row.starts_at.replace(/(\.\d{3})000Z$/u, "$1Z"),
    endsAt: row.ends_at.replace(/(\.\d{3})000Z$/u, "$1Z"),
    capacity: row.pbl_capacity, creditCost: row.pbl_credit_cost,
    availablePlaces: row.pbl_capacity - row.confirmed, cancelled: row.pbl_cancelled,
    acceptingReservations: !row.pbl_cancelled && row.est_active && row.confirmed < row.pbl_capacity && row.before_start };
}
