export const membershipPlans = [
  { code: "monthly", months: 1, totalPriceEur: "10.00", monthlyPriceEur: "10.00" },
  { code: "quarterly", months: 3, totalPriceEur: "27.00", monthlyPriceEur: "9.00" },
  { code: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00" },
  { code: "annual", months: 12, totalPriceEur: "84.00", monthlyPriceEur: "7.00" },
];
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });

export function membershipDate(instant) {
  const parts = Object.fromEntries(calendar.formatToParts(instant).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function currentPeriod(periods, date) {
  return periods.find(period => period.startDate <= date && date < period.endDate);
}

export function requiresAcceptance(request, periods, now) {
  const accepted = request.mrq_accepted_at;
  if (!accepted || request.mrq_accepted_version !== request.mrq_conditions_version ||
      !request.mrq_reference_date || !request.mrq_end_date || request.mrq_estimated_amount_eur === null) return true;
  const today = membershipDate(now), acceptedDate = membershipDate(accepted);
  if (acceptedDate.slice(0, 7) !== today.slice(0, 7) || request.mrq_reference_date.slice(0, 7) !== today.slice(0, 7)) return true;
  const acceptedPeriods = periods.filter(period => period.confirmedAt <= accepted);
  if (!currentPeriod(acceptedPeriods, acceptedDate) || currentPeriod(periods, today)) return false;
  // Ordinary daily proration changes within initial/expired activation keep their acceptance.
  const recalculated = calculateMembershipQuote(request.mrq_plan, periods, now);
  return request.mrq_end_date !== recalculated.endDate || request.mrq_estimated_amount_eur !== recalculated.estimatedAmountEur;
}

function coverageEnd(periods, date) {
  let end = null;
  // Confirmed, non-overlapping periods arrive ordered by start, as in the repository.
  for (const period of periods) {
    if ((period.startDate <= date && date < period.endDate) || (end !== null && period.startDate === end)) end = period.endDate;
  }
  return end;
}

export function calculateMembershipQuote(code, periods, now) {
  const plan = membershipPlans.find(item => item.code === code), referenceDate = membershipDate(now);
  const coveredUntil = coverageEnd(periods, referenceDate);
  const [year, month, day] = referenceDate.split("-").map(Number);
  const endDate = coveredUntil !== null ? addMonths(coveredUntil, plan.months)
    : monthStart(year, month + plan.months + (day <= 15 ? 0 : 1));
  return { plan: code, months: plan.months, totalPriceEur: plan.totalPriceEur,
    monthlyPriceEur: plan.monthlyPriceEur, referenceDate, endDate,
    estimatedAmountEur: coveredUntil !== null ? plan.totalPriceEur : activationAmount(plan, referenceDate, endDate) };
}

// null requires fresh acceptance; neither the request nor confirmed periods are changed.
export function calculateMembershipConfirmation(request, periods, now) {
  if (requiresAcceptance(request, periods, now)) return null;
  const acceptedPeriods = periods.filter(period => period.confirmedAt <= request.mrq_accepted_at);
  const accepted = calculateMembershipQuote(request.mrq_plan, acceptedPeriods, new Date(request.mrq_reference_date + "T12:00:00Z"));
  if (accepted.endDate !== request.mrq_end_date || accepted.estimatedAmountEur !== request.mrq_estimated_amount_eur) return null;
  const plan = membershipPlans.find(item => item.code === request.mrq_plan), today = membershipDate(now);
  const coveredUntil = coverageEnd(periods, today), endDate = request.mrq_end_date;
  if (coveredUntil !== null && (addMonths(coveredUntil, plan.months) !== endDate ||
      plan.totalPriceEur !== request.mrq_estimated_amount_eur)) return null;
  return { startDate: coveredUntil ?? today, endDate,
    confirmedAmountEur: coveredUntil !== null ? plan.totalPriceEur : activationAmount(plan, today, endDate) };
}

function activationAmount(plan, startDate, endDate) {
  const [year, month, day] = startDate.split("-").map(Number), [endYear, endMonth] = endDate.split("-").map(Number);
  const fullMonths = (endYear - year) * 12 + endMonth - month - 1;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthlyCents = BigInt(plan.monthlyPriceEur.replace(".", ""));
  const numerator = monthlyCents * BigInt(days - day + 1 + days * fullMonths);
  // Exact rational cents, rounded only once, with halves upwards.
  const cents = (2n * numerator + BigInt(days)) / (2n * BigInt(days));
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

function addMonths(date, months) {
  const [year, month] = date.split("-").map(Number);
  return monthStart(year, month + months);
}

function monthStart(year, month) {
  return new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
}
