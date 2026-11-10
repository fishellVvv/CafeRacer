import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { pool } from "../../db/pool.js";
import { findPersonalCreditAccount, findEstablishmentCreditAccount, listCreditMovements } from "./credits.repository.js";
import { toCreditMovement } from "./credits.mapper.js";
import { listMembershipAllocationMonths, lockPersonalCreditAccount, sumMembershipAllocations, changeCreditBalance, insertMembershipAllocation, lockEstablishmentCreditAccount, insertAdministrativeCreditMovement } from "./credits.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { lockManagedEstablishment } from "../users/users.repository.js";
import { recordCreditAdjustment } from "../audit/audit.service.js";
import { recordPromotionalTransfer } from "../audit/audit.service.js";
import { lockTransferAccounts, findPromotionalTransfer, insertTransferMovement, findCreditRecipient } from "./credits.repository.js";
import { calculateMembershipAllocation } from "./credits.calculations.js";
import { listConfirmedPeriods } from "../memberships/memberships.repository.js";
import { membershipDate } from "../memberships/memberships.calculations.js";
import { lockCreditReservation, insertReservationConsumption } from "./credits.repository.js";
import { findReservationConsumption, insertReservationRefund } from "./credits.repository.js";

export class InsufficientCreditsError extends Error {}
export class TransferConflictError extends Error {}
export class InvalidCreditReservationError extends Error {}

// The caller owns the transaction, authorizes the reservation and coordinates user/resource
// roots before calling. It must revalidate access after waits, audit confirmation and COMMIT
// all effects together, or ROLLBACK on any error. This service never commits or retries.
export async function consumeReservationCredits(client, reservationId) {
  const reservation = await lockCreditReservation(client, reservationId);
  if (!reservation || reservation.rsv_status !== "confirmed") throw new InvalidCreditReservationError();
  if (reservation.rsv_credits_spent === 0) return null;
  const account = await lockPersonalCreditAccount(client, reservation.rsv_usr_id);
  if (!account) throw new CreditAccountNotFoundError();
  if (account.cac_balance < reservation.rsv_credits_spent) throw new InsufficientCreditsError();
  const balanceAfter = await changeCreditBalance(client, account.cac_id, -reservation.rsv_credits_spent);
  const movement = await insertReservationConsumption(client, { accountId: account.cac_id,
    userId: reservation.rsv_usr_id, reservationId, amount: reservation.rsv_credits_spent, balanceAfter });
  return toCreditMovement(movement);
}

// The caller authorizes the cancellation/refund, coordinates the roots, sets the cancelled
// state and owns revalidation, audit and COMMIT/ROLLBACK, just as for consumption above.
export async function refundReservationCredits(client, reservationId) {
  const reservation = await lockCreditReservation(client, reservationId);
  if (!reservation || reservation.rsv_status !== "cancelled") throw new InvalidCreditReservationError();
  const account = await lockPersonalCreditAccount(client, reservation.rsv_usr_id);
  if (!account) throw new CreditAccountNotFoundError();
  const consumption = await findReservationConsumption(client, reservationId);
  if (reservation.rsv_credits_spent === 0 && !consumption) return null;
  if (!consumption || consumption.cmv_cac_id !== account.cac_id || consumption.cmv_amount !== reservation.rsv_credits_spent) {
    throw new InvalidCreditReservationError();
  }
  const balanceAfter = await changeCreditBalance(client, consumption.cmv_cac_id, consumption.cmv_amount);
  // The existing unique indexes abort the shared transaction on any second refund,
  // including concurrent calls: its tentative balance update cannot be committed alone.
  const movement = await insertReservationRefund(client, { accountId: consumption.cmv_cac_id,
    actorId: reservation.rsv_usr_cancelled_by_id, reservationId, consumptionId: consumption.cmv_id,
    amount: consumption.cmv_amount, balanceAfter });
  return toCreditMovement(movement);
}

export async function getCreditRecipient(context, establishmentId, email, client) {
  const user = await activeCreditUser(context);
  if (user.administrativeRole !== "establishment_manager" || user.managedEstablishmentId !== establishmentId) throw new CreditAuthorizationError();
  const recipient = await findCreditRecipient(client, email);
  if (!recipient) throw new CreditAccountNotFoundError();
  return recipient;
}

export async function transferPromotionalCredits(context, sid, establishmentId, data) {
  try { return await runPromotionalTransfer(context, sid, establishmentId, data, true); }
  catch (error) {
    if (error.code !== "23505" || error.constraint !== "cmv_transfer_direction_uq") throw error;
    // A concurrent UUID on disjoint accounts may win the unique index race. The failed
    // transaction has rolled back; this second transaction can only recognize history.
    return runPromotionalTransfer(context, sid, establishmentId, data, false);
  }
}

async function runPromotionalTransfer(context, sid, establishmentId, data, mayCreate) {
  if (!isSessionContext(context)) throw new CreditAuthenticationError();
  if (context.administrativeRole !== "establishment_manager" || context.managedEstablishmentId !== establishmentId) throw new CreditAuthorizationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const exists = await lockManagedEstablishment(client, establishmentId);
    // The shared context check supports both administrative roles and serializes the
    // actor/recipient roots in ascending order before the acting session and accounts.
    const { validSession } = await lockAdministrativeContext(client, context, sid, data.recipientId);
    if (!exists) throw new CreditAccountNotFoundError();
    const accounts = await lockTransferAccounts(client, establishmentId, data.recipientId);
    if (!validSession()) throw new ProfileAuthenticationError();
    const previous = await findPromotionalTransfer(client, data.transferOperationId);
    if (previous.length) {
      const debit = previous.find(row => row.cmv_direction === "debit"), credit = previous.find(row => row.cmv_direction === "credit");
      if (previous.length !== 2 || !debit || !credit || debit.cac_est_id !== establishmentId || credit.cac_usr_id !== data.recipientId ||
          [debit, credit].some(row => row.cmv_amount !== data.amount || row.cmv_concept !== data.concept)) throw new TransferConflictError();
      if (!validSession()) throw new ProfileAuthenticationError();
      await client.query("COMMIT");
      return { created: false, result: transferResult(debit, data.recipientId) };
    }
    if (!mayCreate) throw new TransferConflictError();
    const source = accounts.find(account => account.cac_est_id === establishmentId), recipient = accounts.find(account => account.cac_usr_id === data.recipientId);
    if (!source || !recipient) throw new CreditAccountNotFoundError();
    if (source.cac_balance < data.amount) throw new InsufficientCreditsError();
    const sourceBalance = await changeCreditBalance(client, source.cac_id, -data.amount);
    const recipientBalance = await changeCreditBalance(client, recipient.cac_id, data.amount);
    const common = { actorId: context.id, operationId: data.transferOperationId, amount: data.amount, concept: data.concept, now: new Date() };
    const debit = await insertTransferMovement(client, { ...common, accountId: source.cac_id, direction: "debit", balanceAfter: sourceBalance });
    await insertTransferMovement(client, { ...common, accountId: recipient.cac_id, direction: "credit", balanceAfter: recipientBalance });
    await recordPromotionalTransfer(client, context.id, debit);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return { created: true, result: transferResult(debit, data.recipientId) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

function transferResult(debit, recipientId) {
  return { transferOperationId: debit.cmv_transfer_operation_id, recipientId, amount: debit.cmv_amount,
    occurredAt: debit.cmv_occurred_at.toISOString(), balanceAfter: debit.cmv_balance_after };
}

export async function adjustCredits(context, sid, targetId, data, increase, promotional = false) {
  if (!isSessionContext(context) || context.administrativeRole !== "general_administrator") throw new ProfileAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    // Establishment roots precede sorted user roots, then the acting session and credit account.
    // Inactive holders remain valid administrative targets; only the actor must be active.
    const exists = !promotional || await lockManagedEstablishment(client, targetId);
    const { validSession } = await lockAdministrativeContext(client, context, sid, promotional ? context.id : targetId);
    if (!exists) throw new CreditAccountNotFoundError();
    const account = promotional ? await lockEstablishmentCreditAccount(client, targetId)
      : await lockPersonalCreditAccount(client, targetId);
    if (!validSession()) throw new ProfileAuthenticationError();
    if (!account) throw new CreditAccountNotFoundError();
    if (!increase && account.cac_balance < data.amount) throw new InsufficientCreditsError();
    const balanceAfter = await changeCreditBalance(client, account.cac_id, increase ? data.amount : -data.amount);
    const movement = await insertAdministrativeCreditMovement(client, { ...data, accountId: account.cac_id,
      actorId: context.id, increase, balanceAfter });
    await recordCreditAdjustment(client, context.id, movement, increase);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return toCreditMovement(movement);
  } catch (error) {
    // Adjustments have no reusable operation identity: never retry an uncertain result.
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function processMembershipCredits() {
  const now = new Date(), currentMonth = membershipDate(now).slice(0, 7) + "-01";
  const candidates = await listMembershipAllocationMonths(now, currentMonth);
  // Discovery may include settled months; only the shared transaction decides what is still due.
  for (const { userId, month } of candidates) await assignMembershipCreditsForMonth(userId, month);
}

// One automatic user/month allocation; administrative confirmation supplies its own transaction.
export async function assignMembershipCreditsForMonth(userId, month) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const account = await lockPersonalCreditAccount(client, userId);
    if (!account) throw new CreditAccountNotFoundError();
    // Take the clock after waiting for the account, before rereading coverage and accumulated credits.
    const amount = await assignMembershipCredits(client, account, userId, new Date(), null, month);
    await client.query("COMMIT");
    return amount;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

// The caller holds this personal account lock for the entire shared transaction.
export async function assignMembershipCredits(client, account, userId, now, actorId, month = membershipDate(now).slice(0, 7) + "-01") {
  if (typeof month !== "string" || !/^\d{4}-(?:0[1-9]|1[0-2])-01$/u.test(month) || month > membershipDate(now).slice(0, 7) + "-01") {
    throw new RangeError("Expected a current or historical allocation month (YYYY-MM-01)");
  }
  const periods = await listConfirmedPeriods(userId, now, client);
  const assigned = await sumMembershipAllocations(client, account.cac_id, month);
  const amount = calculateMembershipAllocation(periods, month, assigned, now);
  if (amount === 0) return 0;
  const [year, number] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10);
  const associated = periods.filter(period => period.startDate < end && period.endDate > month)
    .sort((a, b) => a.startDate === b.startDate ? BigInt(a.id) < BigInt(b.id) ? -1 : 1 : a.startDate > b.startDate ? -1 : 1)[0];
  const balanceAfter = await changeCreditBalance(client, account.cac_id, amount);
  await insertMembershipAllocation(client, { accountId: account.cac_id, periodId: associated.id, month, amount, balanceAfter, actorId, now });
  return amount;
}

export class CreditAuthenticationError extends Error {}
export class CreditAccountNotFoundError extends Error {}
export class CreditAuthorizationError extends Error {}

async function activeCreditUser(context) {
  const user = await currentSessionUser(context);
  if (!user) throw new CreditAuthenticationError();
  return user;
}

async function personalCreditAccount(context) {
  const user = await activeCreditUser(context);
  const account = await findPersonalCreditAccount(user.id);
  if (!account) throw new CreditAccountNotFoundError();
  return account;
}

export async function getPersonalBalance(context) {
  const account = await personalCreditAccount(context);
  return { balance: account.cac_balance };
}

// The administrative router revalidates the active general administrator.
export async function getUserBalance(userId) {
  const account = await findPersonalCreditAccount(userId);
  if (!account) throw new CreditAccountNotFoundError();
  return { balance: account.cac_balance };
}

export async function getUserMovements(userId, pagination) {
  const account = await findPersonalCreditAccount(userId);
  if (!account) throw new CreditAccountNotFoundError();
  return accountMovements(account.cac_id, pagination);
}

async function establishmentCreditAccount(context, establishmentId) {
  const user = await activeCreditUser(context);
  if (user.administrativeRole !== "general_administrator" &&
      (user.administrativeRole !== "establishment_manager" || user.managedEstablishmentId !== establishmentId)) {
    throw new CreditAuthorizationError();
  }
  const account = await findEstablishmentCreditAccount(establishmentId);
  if (!account) throw new CreditAccountNotFoundError();
  return account;
}

export async function getEstablishmentBalance(context, establishmentId) {
  const account = await establishmentCreditAccount(context, establishmentId);
  return { balance: account.cac_balance };
}

export async function getPersonalMovements(context, pagination) {
  const account = await personalCreditAccount(context);
  return accountMovements(account.cac_id, pagination);
}

export async function getEstablishmentMovements(context, establishmentId, pagination) {
  const account = await establishmentCreditAccount(context, establishmentId);
  return accountMovements(account.cac_id, pagination);
}

async function accountMovements(accountId, pagination) {
  const rows = await listCreditMovements(accountId, pagination);
  return { items: rows.slice(0, pagination.pageSize).map(toCreditMovement),
    pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}
