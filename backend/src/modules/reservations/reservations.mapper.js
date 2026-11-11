export function toParkingReservationDetail(row) {
  return { id: row.rsv_id, resourceType: "parking", resourceId: row.rsv_pbl_id,
    establishmentId: row.rsv_est_historical_id, resourceTitle: null,
    startsAt: row.starts_at.replace(/(\.\d{3})000Z$/u, "$1Z"),
    endsAt: row.ends_at.replace(/(\.\d{3})000Z$/u, "$1Z"),
    status: row.rsv_status, creditsSpent: row.rsv_credits_spent,
    confirmedAt: row.rsv_confirmed_at.toISOString(), cancelledAt: row.rsv_cancelled_at?.toISOString() ?? null,
    cancellationOrigin: row.rsv_cancellation_origin, canCancel: row.rsv_status === "confirmed" && row.can_cancel };
}

export function toEventReservationDetail(row) {
  return { ...toParkingReservationDetail({ ...row, rsv_pbl_id: row.rsv_evt_id }), resourceType: "event", resourceTitle: row.resource_title };
}

export function toRideReservationDetail(row) {
  return { ...toParkingReservationDetail({ ...row, rsv_pbl_id: row.rsv_ord_id }), resourceType: "ride", resourceTitle: row.resource_title };
}
