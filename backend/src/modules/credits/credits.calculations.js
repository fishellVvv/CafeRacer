import { membershipDate } from "../memberships/memberships.calculations.js";

// alreadyAssigned is the sum of membership credits for this user/month, not their balance.
// Zero means that no movement is due. Callers supply confirmed calendar-date periods.
export function calculateMembershipAllocation(periods, allocationMonth, alreadyAssigned, now) {
  if (allocationMonth.slice(0, 7) > membershipDate(now).slice(0, 7)) return 0;
  const [year, month] = allocationMonth.split("-").map(Number);
  const start = Date.UTC(year, month - 1, 1), end = Date.UTC(year, month, 1), day = 86400000;
  const days = BigInt((end - start) / day), covered = new Set();
  for (const period of periods) {
    const first = Math.max(start, Date.parse(period.startDate + "T00:00:00Z"));
    const last = Math.min(end, Date.parse(period.endDate + "T00:00:00Z"));
    // UTC indexes represent civil dates only; Madrid DST never changes their length.
    for (let date = first; date < last; date += day) covered.add(date);
  }
  const total = (2n * 1200n * BigInt(covered.size) + days) / (2n * days);
  const difference = total - BigInt(alreadyAssigned);
  return difference > 0n ? Number(difference) : 0;
}
