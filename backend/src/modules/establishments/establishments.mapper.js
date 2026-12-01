function toEstablishment(row, allowMissingCoordinates = false) {
  const latitude = row.est_latitude === null ? null : Number(row.est_latitude);
  const longitude = row.est_longitude === null ? null : Number(row.est_longitude);

  if (
    !((latitude === null && longitude === null && allowMissingCoordinates) ||
      (Number.isFinite(latitude) && Number.isFinite(longitude)))
  ) {
    throw new TypeError("Invalid establishment coordinates");
  }

  return {
    id: String(row.est_id),
    tradeName: row.est_trade_name,
    address: row.est_address,
    latitude,
    longitude,
    description: row.est_description ?? null,
  };
}

function toServiceSummary(service) {
  return {
    id: String(service.esv_id),
    type: { id: String(service.stp_id), name: service.stp_name },
    available: service.esv_available,
  };
}

export function toEstablishmentSummary(row) {
  return { ...toEstablishment(row), services: row.services.map(toServiceSummary) };
}

export function toEstablishmentService(service) {
  const { id, type, available } = toServiceSummary(service);
  return {
    id,
    type,
    name: service.esv_name ?? null,
    description: service.esv_description ?? null,
    available,
  };
}

export function toOperationalInfo(row, services) {
  return { tradeName: row.est_trade_name, openingHours: row.est_opening_hours ?? null, contactPhone: row.est_contact_phone ?? null,
    contactEmail: row.est_contact_email ?? null, operationalNotices: row.est_operational_notices ?? null,
    services: services.map(toEstablishmentService) };
}

export function toEstablishmentDetail(row, services, allowMissingCoordinates = false) {
  return {
    ...toEstablishment(row, allowMissingCoordinates),
    openingHours: row.est_opening_hours ?? null,
    contactPhone: row.est_contact_phone ?? null,
    contactEmail: row.est_contact_email ?? null,
    operationalNotices: row.est_operational_notices ?? null,
    services: services.map(toEstablishmentService),
  };
}
