import { authJson, AuthRequestError, isIdentifier, isObject } from "../auth/auth.js";

export const adminEstablishmentsKey = actorId => ["private", "adminEstablishments", actorId];

export function filterAdminEstablishments(items, search, status) {
  const name = search.trim().toLocaleLowerCase("es");
  return items.filter(item => item.tradeName.toLocaleLowerCase("es").includes(name) &&
    (!status || item.active === (status === "active")));
}
export const adminEstablishmentsOptions = actorId => ({
  queryKey: adminEstablishmentsKey(actorId), meta: { private: true }, staleTime: Infinity, gcTime: 0, retry: false,
  refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
  queryFn: async ({ signal }) => {
    const { status, data } = await authJson("/api/v1/admin/establishments", { signal, headers: { Accept: "application/json" } });
    signal.throwIfAborted();
    if (status !== 200 || !isObject(data) || Object.keys(data).join(",") !== "items" || !Array.isArray(data.items) ||
        !data.items.every(item => isObject(item) && Object.keys(item).sort().join(",") === "active,address,id,tradeName" && isIdentifier(item.id) &&
          [item.tradeName, item.address].every(text => typeof text === "string" && !!text.trim()) && typeof item.active === "boolean")) throw new AuthRequestError();
    return data;
  },
});
