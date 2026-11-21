import { toRouteDetail } from "../routes/routes.mapper.js";

function toCommonActivityFields(row) {
  return {
    type: row.type,
    id: String(row.id),
    title: row.title,
    establishmentId: String(row.establishment_id),
    establishmentName: row.establishment_name,
    startsAt: row.starts_at.toISOString(),
    expectedEndAt: row.expected_end_at.toISOString(),
    cancelled: row.cancelled,
  };
}

export function toActivitySummary(row) {
  return {
    ...toCommonActivityFields(row),
    description: row.description,
    meetingPoint: row.meeting_point,
  };
}

export function toEventDetail(row) {
  return {
    ...toCommonActivityFields(row),
    description: row.description,
    accessMode: row.access_mode,
    capacity: row.capacity,
    creditCost: row.credit_cost,
    registrationStartsAt: row.registration_starts_at?.toISOString() ?? null,
    registrationEndsAt: row.registration_ends_at?.toISOString() ?? null,
    availablePlaces: row.available_places,
  };
}

export function toRideDetail(row, points) {
  return {
    ...toCommonActivityFields(row),
    description: row.description,
    participationConditions: row.participation_conditions,
    meetingPoint: row.meeting_point,
    capacity: row.capacity,
    creditCost: row.credit_cost,
    registrationStartsAt: row.registration_starts_at.toISOString(),
    registrationEndsAt: row.registration_ends_at.toISOString(),
    availablePlaces: row.available_places,
    route: toRouteDetail(row, points),
  };
}

export function toManagedActivitySummary(row) {
  return { ...toCommonActivityFields(row), publicationStatus: row.publication_status };
}
export function toManagedEventDetail(row) {
  return { ...toEventDetail(row), publicationStatus: row.publication_status };
}

export function toManagedRideDetail(row, points) {
  return { ...toRideDetail(row, points), publicationStatus: row.publication_status };
}
