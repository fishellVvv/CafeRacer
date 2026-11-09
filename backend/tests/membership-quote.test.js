import { describe, expect, it } from "vitest";
import { calculateMembershipQuote, calculateMembershipConfirmation, requiresAcceptance } from "../src/modules/memberships/memberships.calculations.js";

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

const confirmedPeriod = (startDate, endDate, confirmedAt) => ({ startDate, endDate, confirmedAt: new Date(confirmedAt) });
function acceptedRequest(plan, acceptedAt, periods = []) {
  const quote = calculateMembershipQuote(plan, periods, new Date(acceptedAt));
  return { mrq_plan: plan, mrq_conditions_version: 1, mrq_accepted_version: 1, mrq_accepted_at: new Date(acceptedAt),
    mrq_reference_date: quote.referenceDate, mrq_end_date: quote.endDate, mrq_estimated_amount_eur: quote.estimatedAmountEur };
}

describe("API-104/110–113 pure confirmation calculations", () => {
  it.each([
    ["semiannual", "2026-10-15T10:00Z", "2026-10-15T10:00Z", "2026-10-15", "2027-04-01", "44.39", "44.39"],
    ["semiannual", "2026-10-16T10:00Z", "2026-10-16T10:00Z", "2026-10-16", "2027-05-01", "52.13", "52.13"],
    ["semiannual", "2026-10-15T10:00Z", "2026-10-15T22:00Z", "2026-10-16", "2027-04-01", "44.39", "44.13"],
    ["monthly", "2026-10-10T10:00Z", "2026-10-20T10:00Z", "2026-10-20", "2026-11-01", "7.10", "3.87"],
    ["monthly", "2027-06-17T10:00Z", "2027-06-18T10:00Z", "2027-06-18", "2027-08-01", "14.67", "14.33"],
    ["monthly", "2024-02-01T10:00Z", "2024-02-29T10:00Z", "2024-02-29", "2024-03-01", "10.00", "0.34"],
    ["monthly", "2025-02-01T10:00Z", "2025-02-28T10:00Z", "2025-02-28", "2025-03-01", "10.00", "0.36"],
    ["annual", "2026-12-31T10:00Z", "2026-12-31T22:59Z", "2026-12-31", "2028-01-01", "84.23", "84.23"],
  ])("confirms accepted %s at %s -> %s without replacing its estimate", (plan, acceptedAt, now, startDate, endDate, estimate, amount) => {
    const request = acceptedRequest(plan, acceptedAt), before = structuredClone(request);
    expect(request.mrq_estimated_amount_eur).toBe(estimate);
    expect(calculateMembershipConfirmation(request, [], new Date(now))).toEqual({ startDate, endDate, confirmedAmountEur: amount });
    expect(request).toEqual(before);
  });

  it("starts an active renewal at the last consecutive confirmed end, across year and modality changes", () => {
    const periods = [confirmedPeriod("2026-08-01", "2026-11-01", "2026-08-01T10:00Z"),
      confirmedPeriod("2026-11-01", "2027-02-01", "2026-10-01T10:00Z")];
    const request = acceptedRequest("quarterly", "2026-10-15T10:00Z", periods), before = structuredClone(periods);
    expect(calculateMembershipConfirmation(request, periods, new Date("2026-10-20T10:00Z")))
      .toEqual({ startDate: "2027-02-01", endDate: "2027-05-01", confirmedAmountEur: "27.00" });
    expect(periods).toEqual(before);
    expect(calculateMembershipConfirmation({ ...request, mrq_end_date: "2027-08-01" }, periods, new Date("2026-10-20T10:00Z"))).toBeNull();
  });

  it("restarts expired coverage on confirmation without recovering uncovered days or changing history", () => {
    const periods = [confirmedPeriod("2026-07-01", "2026-10-01", "2026-07-01T10:00Z")];
    const request = acceptedRequest("semiannual", "2026-10-15T10:00Z", periods), before = structuredClone(periods);
    expect(calculateMembershipConfirmation(request, periods, new Date("2026-10-16T10:00Z")))
      .toEqual({ startDate: "2026-10-16", endDate: "2027-04-01", confirmedAmountEur: "44.13" });
    expect(periods).toEqual(before);
  });

  it("rejects persisted conditions inconsistent with the server calculation at their accepted reference", () => {
    const request = acceptedRequest("semiannual", "2026-10-15T10:00Z"), now = new Date("2026-10-16T10:00Z");
    expect(calculateMembershipConfirmation({ ...request, mrq_end_date: "2027-05-01" }, [], now)).toBeNull();
    expect(calculateMembershipConfirmation({ ...request, mrq_estimated_amount_eur: "1.00" }, [], now)).toBeNull();
  });

  it.each(["absent acceptance", "obsolete version", "new Madrid month"])("requires new acceptance for %s and leaves persisted conditions intact", reason => {
    const request = acceptedRequest("semiannual", "2026-10-15T10:00Z");
    if (reason === "absent acceptance") request.mrq_accepted_at = null;
    if (reason === "obsolete version") request.mrq_conditions_version = 2;
    const now = new Date(reason === "new Madrid month" ? "2026-10-31T23:00Z" : "2026-10-16T10:00Z"), before = structuredClone(request);
    expect(requiresAcceptance(request, [], now)).toBe(true);
    expect(calculateMembershipConfirmation(request, [], now)).toBeNull();
    expect(request).toEqual(before);
  });

  it("requires a fresh acceptance after an active renewal expires and uses the newly accepted reference", () => {
    const periods = [confirmedPeriod("2026-08-01", "2026-11-01", "2026-08-01T10:00Z")];
    const old = acceptedRequest("semiannual", "2026-10-15T10:00Z", periods), now = new Date("2026-11-17T10:00Z");
    expect(calculateMembershipConfirmation(old, periods, now)).toBeNull();
    const fresh = acceptedRequest("semiannual", "2026-11-16T10:00Z", periods);
    expect(calculateMembershipConfirmation(fresh, periods, now))
      .toEqual({ startDate: "2026-11-17", endDate: "2027-06-01", confirmedAmountEur: "51.73" });
    expect(old.mrq_reference_date).toBe("2026-10-15");
  });
});
