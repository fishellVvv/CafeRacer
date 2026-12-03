import { insertReservationCancellation } from "./audit.repository.js";
import { insertMerchandisePublication, insertMerchandiseOperation, insertRideCancellation, insertEventCancellation, insertActivityPublication, insertRideUpdate, insertRideCreation, insertEventOperation, insertRouteCreation, insertRouteUpdate, insertRoutePublication, insertUserOperation, insertMembershipOperation, insertCreditOperation, insertParkingOperation, insertEstablishmentOperation, insertEstablishmentUpdate, insertEstablishmentActivation, insertEstablishmentDeactivation } from "./audit.repository.js";
import { listOperationRecordRows, findOperationRecord } from "./audit.repository.js";
import { toOperationRecordSummary, toOperationRecordDetail } from "./audit.mapper.js";

export async function listOperationRecords({ page, pageSize, ...filters }) {
  const rows = await listOperationRecordRows({ page, pageSize, ...filters });
  return { items: rows.slice(0, pageSize).map(toOperationRecordSummary),
    pagination: { page, pageSize, hasNextPage: rows.length > pageSize } };
}

export async function getOperationRecord(id) {
  const row = await findOperationRecord(id);
  return row ? toOperationRecordDetail(row) : null;
}

export async function recordEstablishmentDeactivation(client, actorId, establishmentId) {
  await insertEstablishmentDeactivation(client, { actorId, establishmentId });
}

export async function recordEstablishmentActivation(client, actorId, establishmentId) {
  await insertEstablishmentActivation(client, { actorId, establishmentId });
}

const establishmentAuditFields = ["tradeName", "address", "description", "latitude", "longitude", "openingHours", "operationalNotices"];
const imageAuditFields = ["fileId", "isPrimary", "sortOrder"];
const pointAuditFields = ["id", "sortOrder", "role", "name", "latitude", "longitude", "establishmentId"];
const routeAuditFields = ["name", "shortDescription", "fullDescription", "geographicArea", "approximateDistanceKm",
  "estimatedDurationMinutes", "difficulty", "routeType", "offroadPercentage", "publicationStatus", "responsibleEstablishmentId", "gpxFileId", "points", "images"];
const eventAuditFields = ["title", "description", "startsAt", "expectedEndAt", "accessMode", "capacity", "creditCost",
  "registrationStartsAt", "registrationEndsAt", "establishmentId", "images"];
const rideAuditFields = ["title", "description", "participationConditions", "meetingPoint", "startsAt", "expectedEndAt",
  "capacity", "creditCost", "registrationStartsAt", "registrationEndsAt", "establishmentId", "routeId", "images"];
const merchandiseAuditFields = ["name", "description", "category", "priceEur", "sizesDescription", "coloursDescription", "featuresDescription", "images"];

// This boundary selects domain fields, not arbitrary request objects or nested metadata.
function selectAuditValues(values, fields, collections = {}) {
  if (values === null) return null;
  if (typeof values !== "object" || Array.isArray(values) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(values))) throw new TypeError("Invalid audit values");
  return Object.fromEntries(fields.filter(field => Object.hasOwn(values, field)).map(field => {
    const value = values[field];
    if (Object.hasOwn(collections, field)) {
      if (!Array.isArray(value) || value.some(item => item === null)) throw new TypeError("Invalid audit collection");
      return [field, value.map(item => selectAuditValues(item, collections[field]))];
    }
    if (value !== null && (!["string", "number", "boolean"].includes(typeof value) ||
        (typeof value === "number" && !Number.isFinite(value)))) throw new TypeError("Invalid audit field");
    return [field, value];
  }));
}

export async function recordEstablishmentServiceChange(client, actorId, establishmentId, previous, updated) {
  const fields = ["typeId", "name", "description", "available"];
  const asValues = item => ({ typeId: item.type.id, name: item.name, description: item.description, available: item.available });
  const next = asValues(updated), prior = previous ? asValues(previous) : {};
  const changed = fields.filter(field => !previous || prior[field] !== next[field]);
  if (previous && !changed.length) return;
  await insertEstablishmentUpdate(client, { actorId, establishmentId,
    previousValues: selectAuditValues({ serviceId: updated.id, ...Object.fromEntries(previous ? changed.map(field => [field, prior[field]]) : []) }, ["serviceId", ...fields]),
    newValues: selectAuditValues({ serviceId: updated.id, ...Object.fromEntries(changed.map(field => [field, next[field]])) }, ["serviceId", ...fields]) });
}

export async function recordEstablishmentUpdate(client, actorId, previous, updated) {
  const changed = establishmentAuditFields.filter(field => previous[field] !== updated[field]);
  const contactChanges = ["contactPhone", "contactEmail"].filter(field => previous[field] !== updated[field]);
  if (!changed.length && !contactChanges.length) return;
  await insertEstablishmentUpdate(client, { actorId, establishmentId: updated.id,
    changeSummary: contactChanges.length ? `Campos de contacto modificados: ${contactChanges.join(", ")}` : null,
    previousValues: changed.length ? selectAuditValues(previous, changed) : null,
    newValues: changed.length ? selectAuditValues(updated, changed) : null });
}

export async function recordEstablishmentGalleryChange(client, actorId, establishmentId, previousValues, newValues) {
  await insertEstablishmentUpdate(client, { actorId, establishmentId,
    previousValues: selectAuditValues(previousValues, ["images"], { images: imageAuditFields }),
    newValues: selectAuditValues(newValues, ["images"], { images: imageAuditFields }) });
}

export async function recordEstablishmentCreation(client, actorId, establishmentId) {
  await insertEstablishmentOperation(client, { actorId, establishmentId });
}

const parkingFields = ["establishmentId", "startsAt", "endsAt", "capacity", "creditCost"];

export async function recordParkingChange(client, actorId, previous, updated) {
  const fields = parkingFields.filter(field => !previous || previous[field] !== updated[field]);
  if (previous && !fields.length) return;
  await insertParkingOperation(client, { actorId, blockId: updated.id, operationType: previous ? "update" : "create",
    previousValues: previous ? selectAuditValues(previous, fields) : null,
    newValues: selectAuditValues(updated, fields) });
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
    previousValues: selectAuditValues(previous, fields),
    newValues: selectAuditValues(updated, fields) });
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
  await insertRouteUpdate(client, { actorId, routeId,
    previousValues: selectAuditValues(previousValues, routeAuditFields, { images: imageAuditFields, points: pointAuditFields }),
    newValues: selectAuditValues(newValues, routeAuditFields, { images: imageAuditFields, points: pointAuditFields }) });
}

export async function recordRoutePublication(client, actorId, routeId, operationType, previousValues, newValues) {
  await insertRoutePublication(client, { actorId, routeId, operationType,
    previousValues: selectAuditValues(previousValues, ["publicationStatus", "responsibleEstablishmentId"]),
    newValues: selectAuditValues(newValues, ["publicationStatus", "responsibleEstablishmentId"]) });
}

export async function recordEventChange(client, actorId, eventId, previousValues, newValues) {
  await insertEventOperation(client, { actorId, eventId,
    previousValues: selectAuditValues(previousValues, eventAuditFields, { images: imageAuditFields }),
    newValues: selectAuditValues(newValues, eventAuditFields, { images: imageAuditFields }) });
}

export async function recordRideCreation(client, actorId, rideId) {
  await insertRideCreation(client, { actorId, rideId });
}

export async function recordRideUpdate(client, actorId, rideId, previousValues, newValues) {
  await insertRideUpdate(client, { actorId, rideId,
    previousValues: selectAuditValues(previousValues, rideAuditFields, { images: imageAuditFields }),
    newValues: selectAuditValues(newValues, rideAuditFields, { images: imageAuditFields }) });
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
  await insertMerchandiseOperation(client, { actorId, productId,
    previousValues: selectAuditValues(previousValues, merchandiseAuditFields, { images: imageAuditFields }),
    newValues: selectAuditValues(newValues, merchandiseAuditFields, { images: imageAuditFields }) });
}

export async function recordMerchandisePublication(client, actorId, productId, action, previousStatus, newStatus) {
  await insertMerchandisePublication(client, { actorId, productId, action, previousStatus, newStatus });
}

export async function recordReservationCancellation(client, actorId, reservationId, reason) {
  await insertReservationCancellation(client, { actorId, reservationId, reason });
}
