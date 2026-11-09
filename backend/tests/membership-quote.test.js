import { describe, expect, it } from "vitest";
import { calculateMembershipQuote } from "../src/modules/memberships/memberships.service.js";

describe("API-92/95 pure membership estimates", () => {
  it.each([
    ["2026-10-15T10:00:00Z", "2026-10-15", "2027-04-01", "44.39"],
    ["2026-10-15T22:00:00Z", "2026-10-16", "2027-05-01", "52.13"],
    ["2026-10-31T12:00:00Z", "2026-10-31", "2027-05-01", "48.26"],
    ["2024-02-29T12:00:00Z", "2024-02-29", "2024-09-01", "48.28"],
    ["2025-02-28T12:00:00Z", "2025-02-28", "2025-09-01", "48.29"],
  ])("estimates initial coverage at %s with Madrid calendar and a single final rounding", (instant, referenceDate, endDate, estimatedAmountEur) => {
    expect(calculateMembershipQuote("semiannual", [], new Date(instant))).toEqual({
      plan: "semiannual", months: 6, totalPriceEur: "48.00", monthlyPriceEur: "8.00", referenceDate, endDate, estimatedAmountEur,
    });
  });

  it("quotes each approved plan at its full price on the first day of a month", () => {
    for (const [plan, endDate, amount] of [["monthly", "2026-11-01", "10.00"], ["quarterly", "2027-01-01", "27.00"],
      ["semiannual", "2027-04-01", "48.00"], ["annual", "2027-10-01", "84.00"]]) {
      expect(calculateMembershipQuote(plan, [], new Date("2026-09-30T22:30:00Z")))
        .toMatchObject({ referenceDate: "2026-10-01", endDate, estimatedAmountEur: amount });
    }
  });

  it("crosses the year and includes the current day's complete charge", () => {
    expect(calculateMembershipQuote("annual", [], new Date("2026-12-31T22:59:59Z")))
      .toMatchObject({ referenceDate: "2026-12-31", endDate: "2028-01-01", estimatedAmountEur: "84.23" });
  });

  it("renews active coverage from its consecutive confirmed end without proration", () => {
    const periods = [{ startDate: "2026-08-01", endDate: "2026-11-01" }, { startDate: "2026-11-01", endDate: "2027-02-01" }];
    expect(calculateMembershipQuote("quarterly", periods, new Date("2026-10-16T10:00:00Z")))
      .toMatchObject({ referenceDate: "2026-10-16", endDate: "2027-05-01", estimatedAmountEur: "27.00" });
  });

  it("treats an exclusive end as expired and a consecutive next period as active", () => {
    const ended = { startDate: "2026-08-01", endDate: "2026-11-01" }, now = new Date("2026-10-31T23:00:00Z");
    expect(calculateMembershipQuote("monthly", [ended], now))
      .toEqual(calculateMembershipQuote("monthly", [], now));
    expect(calculateMembershipQuote("monthly", [ended, { startDate: "2026-11-01", endDate: "2027-02-01" }], now))
      .toMatchObject({ referenceDate: "2026-11-01", endDate: "2027-03-01", estimatedAmountEur: "10.00" });
  });

  it.each([
    ["2026-03-29T00:30:00Z", "2026-03-29T01:30:00Z", "2026-03-29", "48.77"],
    ["2026-10-25T00:30:00Z", "2026-10-25T01:30:00Z", "2026-10-25", "49.81"],
  ])("keeps civil days and prices unchanged across a Madrid clock change at %s", (before, after, referenceDate, estimatedAmountEur) => {
    const quote = calculateMembershipQuote("semiannual", [], new Date(before));
    expect(quote).toMatchObject({ referenceDate, estimatedAmountEur });
    expect(calculateMembershipQuote("semiannual", [], new Date(after))).toEqual(quote);
  });
});
