export function toEstablishmentSummary(row) {
  const latitude = Number(row.est_latitude);
  const longitude = Number(row.est_longitude);

  if (
    row.est_latitude === null || row.est_longitude === null ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude)
  ) {
    throw new TypeError("Invalid establishment coordinates");
  }

  return {
    id: String(row.est_id),
    tradeName: row.est_trade_name,
    address: row.est_address,
    latitude,
    longitude,
  };
}
