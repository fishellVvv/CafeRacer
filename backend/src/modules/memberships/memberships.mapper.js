export const toMembershipPeriod = period => ({ id: period.id, plan: period.plan, startDate: period.startDate, endDate: period.endDate });

export function toPendingMembershipRequest(row, requiresAcceptance) {
  return { id: row.mrq_id, plan: row.mrq_plan, status: row.mrq_status,
    requestedAt: row.mrq_requested_at.toISOString(), conditionsVersion: row.mrq_conditions_version,
    acceptedVersion: row.mrq_accepted_version, conditionsUpdatedAt: row.mrq_conditions_updated_at?.toISOString() ?? null,
    acceptedAt: row.mrq_accepted_at?.toISOString() ?? null,
    conditions: { months: row.mrq_plan_months, totalPriceEur: row.mrq_plan_price_eur, monthlyPriceEur: row.mrq_monthly_price_eur,
      referenceDate: row.mrq_reference_date, endDate: row.mrq_end_date, estimatedAmountEur: row.mrq_estimated_amount_eur },
    requiresAcceptance };
}
