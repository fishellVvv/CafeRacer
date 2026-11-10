import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";
import { promotionalCreditsKey } from "../../credits.js";

export const recipientOptions = (actorId, establishmentId, email) => ({
  queryKey: [...promotionalCreditsKey(actorId, establishmentId), "recipient", email], enabled: Boolean(email),
  meta: { private: true }, gcTime: 0, staleTime: Infinity, retry: false,
  refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson(`/api/v1/establishments/${establishmentId}/credits/recipients?` + new URLSearchParams({ email }),
      { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isObject(data) || Object.keys(data).sort().join(",") !== "id,lastName,name" || !isIdentifier(data.id) ||
        ![data.name, data.lastName].every(value => typeof value === "string" && !!value.trim())) throw new AuthRequestError();
    return data;
  },
});

export async function sendTransfer(establishmentId, body, { signal, csrfToken }) {
  const { status, data } = await authJson(`/api/v1/establishments/${establishmentId}/credits/transfers`, {
    method: "POST", signal, headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(body),
  }, { mutation: true });
  if (![200, 201].includes(status) || !isObject(data) || Object.keys(data).sort().join(",") !== "amount,balanceAfter,occurredAt,recipientId,transferOperationId" ||
      data.transferOperationId !== body.transferOperationId || data.recipientId !== body.recipientId || data.amount !== body.amount ||
      !Number.isSafeInteger(data.balanceAfter) || data.balanceAfter < 0 || typeof data.occurredAt !== "string" ||
      !data.occurredAt.endsWith("Z") || !Number.isFinite(Date.parse(data.occurredAt))) throw new AuthRequestError(undefined, { uncertain: true });
  return data;
}
