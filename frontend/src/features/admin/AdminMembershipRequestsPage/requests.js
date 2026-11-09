import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";
import { hasKeys, isDate, isMoney, isConditions, isMembership, isPending } from "../../membership.js";

export async function confirmMembershipRequest(request, { csrfToken, signal }) {
  const { status, data } = await authJson(`/api/v1/admin/membership-requests/${request.id}/confirm`, {
    method: "POST", signal, headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ conditionsVersion: request.conditionsVersion }),
  }, { mutation: true });
  signal.throwIfAborted();
  if (status !== 200 || !hasKeys(data, "confirmedAmountEur,creditsAssigned,endDate,membershipId,periodId,plan,requestId,startDate") ||
      data.requestId !== request.id || data.plan !== request.plan || !isIdentifier(data.membershipId) || !isIdentifier(data.periodId) ||
      request.membership !== null && data.membershipId !== request.membership.id ||
      !isDate(data.startDate) || !isDate(data.endDate) || data.endDate <= data.startDate || !data.endDate.endsWith("-01") ||
      !isMoney(data.confirmedAmountEur) || !Number.isSafeInteger(data.creditsAssigned) || data.creditsAssigned < 0) {
    throw new AuthRequestError(undefined, { uncertain: true });
  }
  return data;
}

export const membershipRequestsKey = actorId => ["private", "adminMembershipRequests", actorId];
export const listKey = (actorId, page) => [...membershipRequestsKey(actorId), "list", page];

function isRequest(value) {
  if (!isObject(value)) return false;
  const { applicant, membership, ...pending } = value;
  return isPending(pending) && isMembership(membership) && hasKeys(applicant, "email,id,lastName,name") &&
    (pending.requiresAcceptance || pending.acceptedVersion === pending.conditionsVersion && pending.acceptedAt !== null && isConditions(pending.conditions)) &&
    isIdentifier(applicant.id) && ["name", "lastName", "email"].every(key => typeof applicant[key] === "string" && Boolean(applicant[key].trim()));
}

async function getRequests(page, { signal }) {
  const { status, data } = await authJson("/api/v1/admin/membership-requests?" + new URLSearchParams({ page, pageSize: 20 }),
    { signal, headers: { Accept: "application/json" } });
  signal.throwIfAborted();
  if (status !== 200 || !hasKeys(data, "items,pagination") || !Array.isArray(data.items) || data.items.length > 20 ||
      !data.items.every(isRequest) || !hasKeys(data.pagination, "hasNextPage,page,pageSize") ||
      data.pagination.page !== page || data.pagination.pageSize !== 20 || typeof data.pagination.hasNextPage !== "boolean") throw new AuthRequestError();
  return data;
}

export const listOptions = (actorId, page) => ({ meta: { private: true }, queryKey: listKey(actorId, page),
  queryFn: context => getRequests(page, context), staleTime: Infinity, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false });
