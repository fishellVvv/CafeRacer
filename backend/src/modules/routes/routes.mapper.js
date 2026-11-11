const optionalNumber = value => value === null ? null : Number(value);

export function toRouteSummary(row) {
  return {
    id: String(row.rte_id),
    name: row.rte_name,
    shortDescription: row.rte_short_description,
    geographicArea: row.rte_geographic_area,
    approximateDistanceKm: optionalNumber(row.rte_approximate_distance),
    estimatedDurationMinutes: row.rte_estimated_duration,
    difficulty: row.rte_difficulty,
    routeType: row.rte_route_type,
    offroadPercentage: optionalNumber(row.rte_offroad_percentage),
    hasGpx: row.has_gpx,
  };
}

export function toRouteDetail(row, points) {
  return {
    ...toRouteSummary(row),
    fullDescription: row.rte_full_description,
    points: points.map(point => ({
      id: String(point.rpt_id),
      sortOrder: point.rpt_sort_order,
      role: point.rpt_point_role,
      name: point.rpt_name,
      latitude: Number(point.rpt_latitude),
      longitude: Number(point.rpt_longitude),
      establishmentId: point.rpt_est_id === null ? null : String(point.rpt_est_id),
    })),
  };
}

const managedProperties = row => ({
  publicationStatus: row.rte_publication_status,
  originEstablishmentId: row.rte_est_origin_id === null ? null : String(row.rte_est_origin_id),
  responsibleEstablishmentId: row.rte_est_responsible_id === null ? null : String(row.rte_est_responsible_id),
});

export const toManagedRouteSummary = row => ({ ...toRouteSummary(row), ...managedProperties(row) });
export const toManagedRouteDetail = (row, points) => ({ ...toRouteDetail(row, points), ...managedProperties(row) });
