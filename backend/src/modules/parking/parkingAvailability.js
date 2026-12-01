// Shared by parking views and dashboards; only confirmed reservations consume places.
export const confirmedParkingCount = alias => `(SELECT count(*)::int FROM public.reservations r WHERE r.rsv_pbl_id=${alias}.pbl_id AND r.rsv_status='confirmed')`;
