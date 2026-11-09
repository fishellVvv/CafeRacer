import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { listConfirmedPeriods, listConfirmedPeriodsForUsers, listPendingMembershipRequests, findPendingMembershipRequest, lockMembershipUser, insertMembershipRequest, lockMembershipRequest, updatePendingMembershipRequest } from "./memberships.repository.js";
import { toMembershipPeriod, toPendingMembershipRequest, toAdminMembershipRequest } from "./memberships.mapper.js";
import { pool } from "../../db/pool.js";
import { lockOwnSession } from "../users/users.repository.js";
import { sessionDeadline } from "../../security/session-lifetime.js";

import { calculateMembershipQuote, calculateMembershipConfirmation, currentPeriod, membershipDate, requiresAcceptance, membershipPlans } from "./memberships.calculations.js";
import { findMembershipApplicant, lockConfirmationUsers, lockMembershipConfirmation, findMembership, insertMembership, markMembershipConfirmed, insertMembershipPeriod } from "./memberships.repository.js";
import { lockPersonalCreditAccount } from "../credits/credits.repository.js";
import { assignMembershipCredits } from "../credits/credits.service.js";
import { recordMembershipConfirmation } from "../audit/audit.service.js";
export { membershipPlans, calculateMembershipQuote } from "./memberships.calculations.js";

export class MembershipAuthenticationError extends Error {}
export class MembershipRequestConflictError extends Error {}
export class MembershipRequestNotFoundError extends Error {}

export async function confirmMembershipRequest(context, sid, id, version) {
  if (!isSessionContext(context) || context.administrativeRole !== "general_administrator") throw new MembershipAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    // Read immutable ownership only to identify the user roots before taking any request lock.
    const applicantId = await findMembershipApplicant(client, id);
    if (!applicantId) throw new MembershipRequestNotFoundError();
    const users = await lockConfirmationUsers(client, context.id, applicantId);
    const actor = users.find(user => user.usr_id === context.id), applicant = users.find(user => user.usr_id === applicantId);
    if (!actor?.usr_active || actor.usr_administrative_role !== context.administrativeRole ||
        actor.usr_est_managed_id !== context.managedEstablishmentId) throw new MembershipAuthenticationError();
    const session = await lockOwnSession(client, sid, context.id);
    const validSession = () => session?.authenticatedAt !== undefined && isSessionContext(session.user) &&
      session.user.administrativeRole === context.administrativeRole && session.user.managedEstablishmentId === context.managedEstablishmentId &&
      Date.now() < sessionDeadline(session);
    if (!validSession()) throw new MembershipAuthenticationError();
    if (!applicant?.usr_active) throw new MembershipRequestConflictError();
    const request = await lockMembershipConfirmation(client, id);
    if (!request || request.mrq_usr_id !== applicantId) throw new MembershipRequestNotFoundError();
    if (request.mrq_status !== "pending" || request.mrq_conditions_version !== version) throw new MembershipRequestConflictError();
    const account = await lockPersonalCreditAccount(client, applicantId);
    if (!account) throw new MembershipRequestConflictError();
    // Coverage, current membership and allocation totals must all be read after the account lock.
    const now = new Date(), periods = await listConfirmedPeriods(applicantId, now, client);
    const plan = membershipPlans.find(item => item.code === request.mrq_plan);
    if (!plan || plan.months !== request.mrq_plan_months || plan.totalPriceEur !== request.mrq_plan_price_eur ||
        plan.monthlyPriceEur !== request.mrq_monthly_price_eur) throw new MembershipRequestConflictError();
    const result = calculateMembershipConfirmation(request, periods, now);
    if (!result) throw new MembershipRequestConflictError();
    const membershipId = await findMembership(client, applicantId) ?? await insertMembership(client, applicantId);
    await markMembershipConfirmed(client, id, context.id, now, result.confirmedAmountEur);
    const periodId = await insertMembershipPeriod(client, membershipId, id, request.mrq_plan, result);
    const creditsAssigned = await assignMembershipCredits(client, account, applicantId, now, context.id);
    await recordMembershipConfirmation(client, context.id, membershipId, periodId, now);
    if (!validSession()) throw new MembershipAuthenticationError();
    if (membershipDate(new Date()) !== membershipDate(now)) throw new MembershipRequestConflictError();
    await client.query("COMMIT");
    return { requestId: id, membershipId, periodId, plan: request.mrq_plan, ...result, creditsAssigned };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export function createMembershipRequest(context, sid, data) {
  return saveMembershipRequest(context, sid, data);
}

export function changeMembershipRequest(context, sid, id, data) {
  return saveMembershipRequest(context, sid, data, id);
}

async function saveMembershipRequest(context, sid, data, id = null) {
  if (!isSessionContext(context)) throw new MembershipAuthenticationError();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // The user root serializes requests and coordinates with administrative and
    // credential changes. Keep the established user-before-session lock order.
    if (!await lockMembershipUser(client, context)) throw new MembershipAuthenticationError();
    const session = await lockOwnSession(client, sid, context.id);
    const validSession = () => session?.authenticatedAt !== undefined && isSessionContext(session.user) &&
      session.user.administrativeRole === context.administrativeRole && session.user.managedEstablishmentId === context.managedEstablishmentId &&
      Date.now() < sessionDeadline(session);
    if (!validSession()) throw new MembershipAuthenticationError();
    if (id !== null) {
      const request = await lockMembershipRequest(client, context.id, id);
      if (!request) throw new MembershipRequestNotFoundError();
      if (request.mrq_status !== "pending" || request.mrq_conditions_version !== data.conditionsVersion) throw new MembershipRequestConflictError();
    } else if (await findPendingMembershipRequest(context.id, client)) throw new MembershipRequestConflictError();
    // Read time after lock waits, not when the HTTP request first arrived.
    const now = new Date(), periods = await listConfirmedPeriods(context.id, now, client);
    const quote = calculateMembershipQuote(data.plan, periods, now);
    if (Object.entries(data.acceptedConditions).some(([key, value]) => quote[key] !== value)) throw new MembershipRequestConflictError();
    const row = id === null ? await insertMembershipRequest(client, context.id, quote, now)
      : await updatePendingMembershipRequest(client, context.id, id, data.conditionsVersion, quote, now);
    if (!row) throw new MembershipRequestConflictError();
    const saved = toPendingMembershipRequest(row, false);
    if (!validSession()) throw new MembershipAuthenticationError();
    await client.query("COMMIT");
    return saved;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && error.constraint === "mrq_pending_user_uq") throw new MembershipRequestConflictError();
    throw error;
  } finally { client.release(); }
}

async function activeMembershipUser(context) {
  const user = await currentSessionUser(context);
  if (!user) throw new MembershipAuthenticationError();
  return user;
}

export async function getMembershipQuote(context, plan, now = new Date()) {
  const user = await activeMembershipUser(context);
  const periods = await listConfirmedPeriods(user.id, now);
  return calculateMembershipQuote(plan, periods, now);
}

export async function getMembership(context, now = new Date()) {
  const user = await activeMembershipUser(context);
  const periods = await listConfirmedPeriods(user.id, now);
  const pending = await findPendingMembershipRequest(user.id);
  return { membership: membershipFromPeriods(periods, now),
    pendingRequest: pending ? toPendingMembershipRequest(pending, requiresAcceptance(pending, periods, now)) : null };
}

// The administrative router revalidates the active general administrator.
export async function listMembershipRequests(pagination, now = new Date()) {
  const rows = await listPendingMembershipRequests(pagination);
  const page = rows.slice(0, pagination.pageSize), byUser = new Map(page.map(row => [row.usr_id, []]));
  if (page.length) {
    const periods = await listConfirmedPeriodsForUsers([...byUser.keys()], now);
    for (const period of periods) byUser.get(period.userId).push(period);
  }
  return { items: page.map(row => {
    const periods = byUser.get(row.usr_id);
    return toAdminMembershipRequest(row, membershipFromPeriods(periods, now), requiresAcceptance(row, periods, now));
  }), pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}

function membershipFromPeriods(periods, now) {
  const current = currentPeriod(periods, membershipDate(now));
  // Non-overlapping periods ordered by start also have increasing exclusive ends.
  const latest = periods.at(-1);
  return latest ? { id: latest.membershipId, active: Boolean(current),
    currentPeriod: current ? toMembershipPeriod(current) : null, latestPeriod: toMembershipPeriod(latest) } : null;
}
