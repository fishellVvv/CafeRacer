export const toMembershipPeriod = period => ({ id: period.id, plan: period.plan, startDate: period.startDate, endDate: period.endDate });

export function toAdminMembershipRequest(row, membership, requiresAcceptance) {
  return { ...toPendingMembershipRequest(row, requiresAcceptance),
    applicant: { id: row.usr_id, name: row.usr_name, lastName: row.usr_last_name, email: row.usr_email }, membership };
}

export function toPendingMembershipRequest(row, requiresAcceptance) {
  return { id: row.mrq_id, plan: row.mrq_plan, status: row.mrq_status,
    requestedAt: row.mrq_requested_at.toISOString(), conditionsVersion: row.mrq_conditions_version,
    acceptedVersion: row.mrq_accepted_version, conditionsUpdatedAt: row.mrq_conditions_updated_at?.toISOString() ?? null,
    acceptedAt: row.mrq_accepted_at?.toISOString() ?? null,
    conditions: { months: row.mrq_plan_months, totalPriceEur: row.mrq_plan_price_eur, monthlyPriceEur: row.mrq_monthly_price_eur,
      referenceDate: row.mrq_reference_date, endDate: row.mrq_end_date, estimatedAmountEur: row.mrq_estimated_amount_eur },
    requiresAcceptance };
}
