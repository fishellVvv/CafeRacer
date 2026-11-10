import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { pool } from "../../db/pool.js";
import { findPersonalCreditAccount, findEstablishmentCreditAccount, listCreditMovements } from "./credits.repository.js";
import { toCreditMovement } from "./credits.mapper.js";
import { listMembershipAllocationMonths, lockPersonalCreditAccount, sumMembershipAllocations, changeCreditBalance, insertMembershipAllocation, lockEstablishmentCreditAccount, insertAdministrativeCreditMovement } from "./credits.repository.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { lockManagedEstablishment } from "../users/users.repository.js";
import { recordCreditAdjustment } from "../audit/audit.service.js";
import { calculateMembershipAllocation } from "./credits.calculations.js";
import { listConfirmedPeriods } from "../memberships/memberships.repository.js";
import { membershipDate } from "../memberships/memberships.calculations.js";

export class InsufficientCreditsError extends Error {}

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
