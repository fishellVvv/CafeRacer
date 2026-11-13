import { insertReservationCancellation } from "./audit.repository.js";
import { insertMerchandisePublication, insertMerchandiseOperation, insertRideCancellation, insertEventCancellation, insertActivityPublication, insertRideUpdate, insertRideCreation, insertEventOperation, insertRouteCreation, insertRouteUpdate, insertRoutePublication, insertUserOperation, insertMembershipOperation, insertCreditOperation, insertParkingOperation, insertEstablishmentOperation, insertEstablishmentUpdate, insertEstablishmentActivation, insertEstablishmentDeactivation } from "./audit.repository.js";

export async function recordEstablishmentDeactivation(client, actorId, establishmentId) {
  await insertEstablishmentDeactivation(client, { actorId, establishmentId });
}

export async function recordEstablishmentActivation(client, actorId, establishmentId) {
  await insertEstablishmentActivation(client, { actorId, establishmentId });
}

const establishmentAuditFields = ["tradeName", "address", "description", "latitude", "longitude", "openingHours", "operationalNotices"];

export async function recordEstablishmentServiceChange(client, actorId, establishmentId, previous, updated) {
  const fields = ["typeId", "name", "description", "available"];
  const asValues = item => ({ typeId: item.type.id, name: item.name, description: item.description, available: item.available });
  const next = asValues(updated), prior = previous ? asValues(previous) : {};
  const changed = fields.filter(field => !previous || prior[field] !== next[field]);
  if (previous && !changed.length) return;
  await insertEstablishmentUpdate(client, { actorId, establishmentId,
    previousValues: { serviceId: updated.id, ...Object.fromEntries(previous ? changed.map(field => [field, prior[field]]) : []) },
    newValues: { serviceId: updated.id, ...Object.fromEntries(changed.map(field => [field, next[field]])) } });
}

export async function recordEstablishmentUpdate(client, actorId, previous, updated) {
  const changed = establishmentAuditFields.filter(field => previous[field] !== updated[field]);
  // Contact changes still require a record, without copying personal contact data.
  if (!changed.length && previous.contactPhone === updated.contactPhone && previous.contactEmail === updated.contactEmail) return;
  await insertEstablishmentUpdate(client, { actorId, establishmentId: updated.id,
    previousValues: Object.fromEntries(changed.map(field => [field, previous[field]])),
    newValues: Object.fromEntries(changed.map(field => [field, updated[field]])) });
}

export async function recordEstablishmentGalleryChange(client, actorId, establishmentId, previousValues, newValues) {
  await insertEstablishmentUpdate(client, { actorId, establishmentId, previousValues, newValues });
}

export async function recordEstablishmentCreation(client, actorId, establishmentId) {
  await insertEstablishmentOperation(client, { actorId, establishmentId });
}

const parkingFields = ["establishmentId", "startsAt", "endsAt", "capacity", "creditCost"];

export async function recordParkingChange(client, actorId, previous, updated) {
  const fields = parkingFields.filter(field => !previous || previous[field] !== updated[field]);
  if (previous && !fields.length) return;
  await insertParkingOperation(client, { actorId, blockId: updated.id, operationType: previous ? "update" : "create",
    previousValues: previous ? Object.fromEntries(fields.map(field => [field, previous[field]])) : null,
    newValues: Object.fromEntries(fields.map(field => [field, updated[field]])) });
}

export async function recordParkingCancellation(client, actorId, blockId) {
  await insertParkingOperation(client, { actorId, blockId, operationType: "cancel",
    previousValues: { cancelled: false }, newValues: { cancelled: true } });
}

export async function recordCreditAdjustment(client, actorId, movement, increase) {
  // The immutable movement already explains the amount, reason, comment and resulting balance.
  await insertCreditOperation(client, { actorId, movementId: movement.cmv_id,
    operationType: increase ? "credit_increase" : "credit_decrease", now: movement.cmv_occurred_at });
}

export async function recordPromotionalTransfer(client, actorId, debit) {
  await insertCreditOperation(client, { actorId, movementId: debit.cmv_id,
    operationType: "promotional_transfer", now: debit.cmv_occurred_at });
}

export async function recordMembershipConfirmation(client, actorId, membershipId, periodId, now) {
  // Remaining details are reconstructed through the immutable period and its request.
  await insertMembershipOperation(client, { actorId, membershipId, periodId, now });
}

// Central allowlist for administrative role and assignment changes.
const administrationFields = ["administrativeRole", "managedEstablishmentId"];

export async function recordAdministrationChange(client, actorId, previous, updated) {
  const fields = administrationFields.filter(field => previous[field] !== updated[field]);
  if (!fields.length) return;
  // A combined role/assignment change is one role operation with both changed values.
  const roleChanged = fields.includes("administrativeRole");
  const operationType = roleChanged
    ? updated.administrativeRole === null ? "clear_role" : "set_role"
    : updated.managedEstablishmentId === null ? "clear_manager" : "set_manager";
  await insertUserOperation(client, { actorId, userId: updated.id, operationType,
    previousValues: Object.fromEntries(fields.map(field => [field, previous[field]])),
    newValues: Object.fromEntries(fields.map(field => [field, updated[field]])) });
}

export async function recordAccountActivation(client, actorId, userId) {
  await insertUserOperation(client, { actorId, userId, operationType: "activate",
    previousValues: { active: false }, newValues: { active: true } });
}

export async function recordAccountDeactivation(client, actorId, userId) {
  await insertUserOperation(client, { actorId, userId, operationType: "deactivate",
    previousValues: { active: true }, newValues: { active: false } });
}

export async function recordRouteCreation(client, actorId, routeId) {
  await insertRouteCreation(client, { actorId, routeId });
}

export async function recordRouteUpdate(client, actorId, routeId, previousValues, newValues) {
  await insertRouteUpdate(client, { actorId, routeId, previousValues, newValues });
}

export async function recordRoutePublication(client, actorId, routeId, operationType, previousValues, newValues) {
  await insertRoutePublication(client, { actorId, routeId, operationType, previousValues, newValues });
}

export async function recordEventChange(client, actorId, eventId, previousValues, newValues) {
  await insertEventOperation(client, { actorId, eventId, previousValues, newValues });
}

export async function recordRideCreation(client, actorId, rideId) {
  await insertRideCreation(client, { actorId, rideId });
}

export async function recordRideUpdate(client, actorId, rideId, previousValues, newValues) {
  await insertRideUpdate(client, { actorId, rideId, previousValues, newValues });
}

export async function recordActivityPublication(client, actorId, resourceId, type, action, previousStatus, newStatus) {
  await insertActivityPublication(client, { actorId, resourceId, type, action, previousStatus, newStatus });
}

export async function recordEventCancellation(client, actorId, eventId) {
  await insertEventCancellation(client, { actorId, eventId });
}

export async function recordRideCancellation(client, actorId, rideId) {
  await insertRideCancellation(client, { actorId, rideId });
}

export async function recordMerchandiseChange(client, actorId, productId, previousValues, newValues) {
  await insertMerchandiseOperation(client, { actorId, productId, previousValues, newValues });
}

export async function recordMerchandisePublication(client, actorId, productId, action, previousStatus, newStatus) {
  await insertMerchandisePublication(client, { actorId, productId, action, previousStatus, newStatus });
}

export async function recordReservationCancellation(client, actorId, reservationId, reason) {
  await insertReservationCancellation(client, { actorId, reservationId, reason });
}
