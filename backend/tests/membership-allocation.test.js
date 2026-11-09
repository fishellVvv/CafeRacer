import { describe, expect, it } from "vitest";
import { calculateMembershipAllocation } from "../src/modules/credits/credits.calculations.js";
import { calculateMembershipConfirmation, calculateMembershipQuote } from "../src/modules/memberships/memberships.calculations.js";

const period = (startDate, endDate) => ({ startDate, endDate });
const now = new Date("2026-10-16T10:00Z");

describe("API-118/119/137 pure monthly membership allocation", () => {
  it.each([
    ["2026-10-01", [period("2026-09-16", "2026-11-01")], 1200],
    ["2026-10-01", [period("2026-10-16", "2026-11-01")], 619],
    ["2026-10-01", [period("2026-09-01", "2026-10-01")], 0],
    ["2026-10-01", [period("2026-11-01", "2027-02-01")], 0],
    ["2026-10-01", [], 0],
    ["2024-02-01", [period("2024-02-29", "2024-03-01")], 41],
    ["2025-02-01", [period("2025-02-28", "2025-03-01")], 43],
    ["2025-12-01", [period("2025-12-31", "2026-01-01")], 39],
  ])("allocates %s from covered civil days only", (month, periods, amount) => {
    expect(calculateMembershipAllocation(periods, month, 0, now)).toBe(amount);
  });

  it("unites consecutive, overlapping and duplicate date intervals without intermediate rounding or mutation", () => {
    // Exercise the union with clipped date intervals: two separately rounded days would be 39 + 39, not 77.
    const periods = [period("2026-10-02", "2026-10-03"), period("2026-10-01", "2026-10-02"), period("2026-10-01", "2026-10-03")];
    const before = structuredClone(periods);
    expect(calculateMembershipAllocation(periods, "2026-10-01", 0, now)).toBe(77);
    expect(periods).toEqual(before);
    expect(calculateMembershipAllocation([period("2026-09-01", "2026-10-01"), period("2026-10-01", "2026-11-01")], "2026-10-01", 0, now)).toBe(1200);
  });

  it("adds only the positive difference from recorded allocations, independent of current balance", () => {
    const periods = [period("2026-10-16", "2026-11-01")];
    expect(calculateMembershipAllocation(periods, "2026-10-01", 600, now)).toBe(19);
    expect(calculateMembershipAllocation(periods, "2026-10-01", "619", now)).toBe(0);
    expect(calculateMembershipAllocation(periods, "2026-10-01", "9007199254740993", now)).toBe(0);
    expect(calculateMembershipAllocation([...periods, period("2026-10-01", "2026-11-01")], "2026-10-01", 619, now)).toBe(581);
  });

  it("does not prepay future months and uses the Madrid month boundary", () => {
    const periods = [period("2026-11-01", "2027-02-01")];
    expect(calculateMembershipAllocation(periods, "2026-11-01", 0, new Date("2026-10-31T22:59:59Z"))).toBe(0);
    expect(calculateMembershipAllocation(periods, "2026-11-01", 0, new Date("2026-10-31T23:00Z"))).toBe(1200);
    // Historical recovery is allowed even if the membership is now expired.
    expect(calculateMembershipAllocation(periods, "2026-11-01", 1200, new Date("2027-02-01T10:00Z"))).toBe(0);
  });

  it("combines a future active-renewal period with existing coverage without granting future credits", () => {
    const existing = [{ ...period("2026-08-01", "2026-11-01"), confirmedAt: new Date("2026-08-01T10:00Z") }];
    const quote = calculateMembershipQuote("semiannual", existing, now);
    const request = { mrq_plan: quote.plan, mrq_conditions_version: 1, mrq_accepted_version: 1, mrq_accepted_at: now,
      mrq_reference_date: quote.referenceDate, mrq_end_date: quote.endDate, mrq_estimated_amount_eur: quote.estimatedAmountEur };
    const next = calculateMembershipConfirmation(request, existing, now);
    expect(next).toEqual({ startDate: "2026-11-01", endDate: "2027-05-01", confirmedAmountEur: "48.00" });
    expect(calculateMembershipAllocation([...existing, next], "2026-10-01", 1200, now)).toBe(0);
    expect(calculateMembershipAllocation([...existing, next], "2026-11-01", 0, now)).toBe(0);
  });
});
