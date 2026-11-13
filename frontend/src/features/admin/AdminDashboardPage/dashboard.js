import { authJson, AuthRequestError, isIdentifier, isObject } from "../../auth/auth.js";
import { validRecord } from "../AdminAuditPage/audit.js";
const exact = (value, keys) => isObject(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
export const planLabels = { monthly: "Mensual", quarterly: "Trimestral", semiannual: "Semestral", annual: "Anual" };
export const dashboardKey = actorId => ["private", "adminDashboard", actorId];
export const dashboardOptions = actorId => ({ queryKey: dashboardKey(actorId), meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson("/api/v1/admin/dashboard", { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !exact(data, ["indicators", "pendingMembershipRequests", "recentOperations"]) ||
      !exact(data.indicators, ["activeEstablishments", "activeUsers", "pendingMembershipRequests", "publishedRoutes"]) ||
      !Object.values(data.indicators).every(value => Number.isSafeInteger(value) && value >= 0) ||
      !Array.isArray(data.pendingMembershipRequests) || data.pendingMembershipRequests.length > 5 || !data.pendingMembershipRequests.every(item =>
        exact(item, ["id", "plan", "status", "requestedAt", "applicantId", "applicantName", "applicantLastName"]) && isIdentifier(item.id) && isIdentifier(item.applicantId) &&
        Object.hasOwn(planLabels, item.plan) && item.status === "pending" && typeof item.requestedAt === "string" && item.requestedAt.endsWith("Z") && Number.isFinite(Date.parse(item.requestedAt)) &&
        typeof item.applicantName === "string" && typeof item.applicantLastName === "string") ||
      !Array.isArray(data.recentOperations) || data.recentOperations.length > 5 || !data.recentOperations.every(item => validRecord(item))) throw new AuthRequestError();
    return data;
  } });
