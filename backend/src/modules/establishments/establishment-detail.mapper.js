import { toEstablishmentSummary } from "./establishment-summary.mapper.js";

export function toEstablishmentDetail(row, services) {
  return {
    ...toEstablishmentSummary(row),
    description: row.est_description ?? null,
    openingHours: row.est_opening_hours ?? null,
    contactPhone: row.est_contact_phone ?? null,
    contactEmail: row.est_contact_email ?? null,
    operationalNotices: row.est_operational_notices ?? null,
    services: services.map((service) => ({
      id: String(service.esv_id),
      type: { id: String(service.stp_id), name: service.stp_name },
      name: service.esv_name ?? null,
      description: service.esv_description ?? null,
      available: service.esv_available,
    })),
  };
}
