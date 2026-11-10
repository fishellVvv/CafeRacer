import { authJson, AuthRequestError } from "../../auth/auth.js";
import { isCreditMovement } from "../../credits.js";

export const reasonLabels = { correction: "Corrección", promotion: "Promoción", other: "Otro" };

export async function sendAdjustment(target, increase, body, { signal, csrfToken }) {
  const url = `/api/v1/admin/${target.kind === "user" ? "users" : "establishments"}/${target.id}/credits/${increase ? "increases" : "decreases"}`;
  const { status, data } = await authJson(url, { method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(body),
  }, { mutation: true });
  if (status !== 201 || !isCreditMovement(data) || Object.keys(data).sort().join(",") !== "amount,balanceAfter,comment,concept,details,direction,id,occurredAt,operationType,origin,reasonType" ||
      data.operationType !== (increase ? "admin_increase" : "admin_decrease") || data.direction !== (increase ? "credit" : "debit") || data.origin !== "human" ||
      data.amount !== body.amount || data.reasonType !== body.reasonType || data.comment !== body.comment || data.details !== null) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}
