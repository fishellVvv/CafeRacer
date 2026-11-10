import { insertUserOperation, insertMembershipOperation, insertCreditOperation, insertParkingOperation } from "./audit.repository.js";

const parkingFields = ["establishmentId", "startsAt", "endsAt", "capacity", "creditCost"];

export async function recordParkingChange(client, actorId, previous, updated) {
  const fields = parkingFields.filter(field => !previous || previous[field] !== updated[field]);
  await insertParkingOperation(client, { actorId, blockId: updated.id, operationType: previous ? "update" : "create",
    previousValues: previous ? Object.fromEntries(fields.map(field => [field, previous[field]])) : null,
    newValues: Object.fromEntries(fields.map(field => [field, updated[field]])) });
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
