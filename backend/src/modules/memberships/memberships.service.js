import { currentSessionUser, isSessionContext } from "../auth/auth.service.js";
import { listConfirmedPeriods, findPendingMembershipRequest, lockMembershipUser, insertMembershipRequest, lockMembershipRequest, updatePendingMembershipRequest } from "./memberships.repository.js";
import { toMembershipPeriod, toPendingMembershipRequest } from "./memberships.mapper.js";
import { pool } from "../../db/pool.js";
import { lockOwnSession } from "../users/users.repository.js";
import { sessionDeadline } from "../../security/session-lifetime.js";

export const membershipPlans = [
  { code: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00" },
  { code: "quarterly", months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00" },
  { code: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00" },
  { code: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00" },
];
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });

export class MembershipAuthenticationError extends Error {}
export class MembershipRequestConflictError extends Error {}
export class MembershipRequestNotFoundError extends Error {}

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
  const current = currentPeriod(periods, membershipDate(now));
  // Non-overlapping periods ordered by start also have increasing exclusive ends.
  const latest = periods.at(-1);
  return { membership: latest ? { id: latest.membershipId, active: Boolean(current),
    currentPeriod: current ? toMembershipPeriod(current) : null, latestPeriod: toMembershipPeriod(latest) } : null,
    pendingRequest: pending ? toPendingMembershipRequest(pending, requiresAcceptance(pending, periods, now)) : null };
}

function currentPeriod(periods, date) {
  return periods.find(period => period.startDate <= date && date < period.endDate);
}

function requiresAcceptance(request, periods, now) {
  const accepted = request.mrq_accepted_at;
  if (!accepted || request.mrq_accepted_version !== request.mrq_conditions_version ||
      !request.mrq_reference_date || !request.mrq_end_date || request.mrq_estimated_amount_eur === null) return true;
  const today = membershipDate(now), acceptedDate = membershipDate(accepted);
  if (acceptedDate.slice(0, 7) !== today.slice(0, 7) || request.mrq_reference_date.slice(0, 7) !== today.slice(0, 7)) return true;
  const acceptedPeriods = periods.filter(period => period.confirmedAt <= accepted);
  if (!currentPeriod(acceptedPeriods, acceptedDate) || currentPeriod(periods, today)) return false;
  // Only expiry of an active renewal triggers this comparison; ordinary daily
  // proration changes within an initial/expired activation keep their acceptance.
  const recalculated = calculateMembershipQuote(request.mrq_plan, periods, now);
  return request.mrq_end_date !== recalculated.endDate || request.mrq_estimated_amount_eur !== recalculated.estimatedAmountEur;
}

function membershipDate(instant) {
  const parts = Object.fromEntries(calendar.formatToParts(instant).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Pure estimate: no acceptance, persistence or future confirmation is performed.
export function calculateMembershipQuote(code, periods, now) {
  const plan = membershipPlans.find(item => item.code === code);
  const referenceDate = membershipDate(now);
  let coverageEnd = null;
  // The repository orders non-overlapping periods by start date. Extend only
  // contiguous coverage, including renewals already confirmed for the future.
  for (const period of periods) {
    if ((period.startDate <= referenceDate && referenceDate < period.endDate) ||
        (coverageEnd !== null && period.startDate === coverageEnd)) coverageEnd = period.endDate;
  }
  const [year, month, day] = referenceDate.split("-").map(Number);
  let endDate, estimatedAmountEur;
  if (coverageEnd !== null) {
    const [endYear, endMonth] = coverageEnd.split("-").map(Number);
    endDate = monthStart(endYear, endMonth + plan.months);
    estimatedAmountEur = plan.totalPriceEur;
  } else {
    const fullMonths = day <= 15 ? plan.months - 1 : plan.months;
    endDate = monthStart(year, month + fullMonths + 1);
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const monthlyCents = BigInt(plan.monthlyPriceEur.replace(".", ""));
    const numerator = monthlyCents * BigInt(days - day + 1 + days * fullMonths);
    // Exact rational arithmetic in cents, rounded once at the end (positive amounts).
    const cents = (2n * numerator + BigInt(days)) / (2n * BigInt(days));
    estimatedAmountEur = `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
  }
  return { plan: code, months: plan.months, totalPriceEur: plan.totalPriceEur,
    monthlyPriceEur: plan.monthlyPriceEur, referenceDate, endDate, estimatedAmountEur };
}

function monthStart(year, month) {
  return new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
}
