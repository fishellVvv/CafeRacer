import { HttpError } from "../../http/http-error.js";
import { toOperationRecordSummary } from "../audit/audit.mapper.js";
import { findAdminDashboard, findEstablishmentDashboard } from "./dashboards.repository.js";

function integer(value) {
  const result = Number(value);
  if (value === null || value === undefined || !Number.isSafeInteger(result) || result < 0) throw new TypeError("Invalid dashboard indicator");
  return result;
}
export async function establishmentDashboard(id) {
  const row = await findEstablishmentDashboard(id);
  if (!row) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
  return { establishmentId: row.establishment_id, indicators: { upcomingEvents: integer(row.events), upcomingRides: integer(row.rides),
    futureConfirmedReservations: integer(row.reservations), upcomingParkingBlocks: integer(row.blocks), promotionalBalance: integer(row.balance) },
  upcomingActivities: row.activities, upcomingParkingBlocks: row.parking };
}
export async function adminDashboard() {
  const row = await findAdminDashboard();
  return { indicators: { activeEstablishments: integer(row.establishments), activeUsers: integer(row.users),
    pendingMembershipRequests: integer(row.requests), publishedRoutes: integer(row.routes) },
  pendingMembershipRequests: row.pending, recentOperations: row.recent.map(toOperationRecordSummary) };
}
