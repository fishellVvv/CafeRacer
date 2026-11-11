import { QueryClient } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { useSession } from "./useSession.js";
import { anonymousSession, replaceSession, sessionKey, sessionOptions } from "./session.js";

const user = { id: "25", name: "Eva", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };

describe("shared in-memory session and identity boundaries", () => {
  it.each([
    { ...user, administrativeRole: "general_administrator" },
    { ...user, administrativeRole: "establishment_manager", managedEstablishmentId: "1" },
  ])("removes private queries when permissions change for the same identity: %j", async previous => {
    const client = new QueryClient();
    client.setQueryData(sessionKey, { authenticated: true, user: previous });
    client.setQueryData(["private", "adminUsers", user.id], { items: ["old-private-data"] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(authenticated)));
    await sessionOptions(client).queryFn({ signal: new AbortController().signal });
    expect(client.getQueryData(["private", "adminUsers", user.id])).toBeUndefined(); client.clear();
  });
  it("a guarded cleanup does not replace another identity or cancel its private queries", async () => {
    const client = new QueryClient();
    client.setQueryData(sessionKey, authenticated);
    const expected = client.getQueryData(sessionKey);
    const next = { authenticated: true, user: { ...user, id: "26" } };
    const cancel = client.cancelQueries.bind(client);
    vi.spyOn(client, "cancelQueries").mockImplementationOnce(async options => {
      await cancel(options);
      client.setQueryData(sessionKey, next); client.setQueryData(["private", "26"], "new-user-data");
    });
    expect(await replaceSession(client, anonymousSession, { expected })).toBe(false);
    expect(client.getQueryData(sessionKey)).toEqual(next); expect(client.getQueryData(["private", "26"])).toBe("new-user-data");
    expect(await replaceSession(client, null, { expected })).toBe(false); client.clear();
  });
  it("deduplicates consumers and performs no focus/reconnect polling or retry", async () => {
    const client = new QueryClient();
    const fetch = vi.fn().mockImplementation(async () => Response.json(authenticated)); vi.stubGlobal("fetch", fetch);
    const wrapper = ({ children }) => createElement(QueryClientProvider, { client }, children);
    const first = renderHook(useSession, { wrapper }), second = renderHook(useSession, { wrapper });
    await waitFor(() => expect(first.result.current.authenticated).toBe(true));
    expect(second.result.current.data).toEqual(authenticated); expect(fetch).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event("focus")); window.dispatchEvent(new Event("online"));
    expect(fetch).toHaveBeenCalledOnce();
    expect(sessionOptions(client)).toMatchObject({ staleTime: Infinity, gcTime: 0, retry: false,
      refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false });
    first.unmount(); second.unmount(); client.clear();
  });

  it("cancels private requests even when transport ignores abort, removes private mutations and retains only approved public queries", async () => {
    const client = new QueryClient(); let resolveLate, signal, resolvePublic, publicSignal;
    client.setQueryData(sessionKey, authenticated);
    client.setQueryData(["establishments", "list"], { items: [] });
    client.setQueryData(["routes", "list"], { items: ["public-route"] });
    client.setQueryData(["activities", "list", "events"], { items: ["public-event"] });
    client.setQueryData(["activities", "event", "2"], { title: "public-event" });
    client.setQueryData(["merchandise", "list", "", ""], { items: ["public-product"] });
    client.setQueryData(["merchandise", "detail", "2"], { name: "public-product" });
    client.setQueryData(["activities", "private", "2"], { marker: "private" });
    client.setQueryData(["routes", "detail", "9007199254740993"], { name: "public-route" });
    client.setQueryData(["diagnostics", "health"], { status: "ok" });
    client.setQueryData(["account", "profile"], { privateMarker: "previous-identity" });
    await client.fetchQuery({ queryKey: ["establishments", "detail", "1"], meta: { private: true }, queryFn: async () => "private override" });
    const pending = client.fetchQuery({ queryKey: ["private", "pending"], queryFn: context => {
      signal = context.signal; return new Promise(resolve => { resolveLate = resolve; });
    } }).catch(() => undefined);
    const publicPending = client.fetchQuery({ queryKey: ["routes", "detail", "2"], queryFn: context => {
      publicSignal = context.signal; return new Promise(resolve => { resolvePublic = resolve; });
    } });
    client.getMutationCache().build(client, { mutationKey: ["private", "mutation"] });
    await replaceSession(client, anonymousSession);
    expect(signal.aborted).toBe(true);
    expect(publicSignal.aborted).toBe(false);
    resolvePublic({ name: "public route" }); await publicPending;
    resolveLate({ privateMarker: "late-previous-identity" }); await pending;
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
    expect(client.getQueryData(["private", "pending"])).toBeUndefined();
    expect(client.getQueryData(["account", "profile"])).toBeUndefined();
    expect(client.getQueryData(["establishments", "detail", "1"])).toBeUndefined();
    expect(client.getQueryData(["establishments", "list"])).toEqual({ items: [] });
    expect(client.getQueryData(["routes", "list"])).toEqual({ items: ["public-route"] });
    expect(client.getQueryData(["activities", "list", "events"])).toEqual({ items: ["public-event"] });
    expect(client.getQueryData(["activities", "event", "2"])).toEqual({ title: "public-event" });
    expect(client.getQueryData(["merchandise", "list", "", ""])).toEqual({ items: ["public-product"] });
    expect(client.getQueryData(["merchandise", "detail", "2"])).toEqual({ name: "public-product" });
    expect(client.getQueryData(["activities", "private", "2"])).toBeUndefined();
    expect(client.getQueryData(["routes", "detail", "9007199254740993"])).toEqual({ name: "public-route" });
    expect(client.getQueryData(["diagnostics", "health"])).toEqual({ status: "ok" });
    expect(client.getMutationCache().getAll()).toHaveLength(0); client.clear();
  });

  it.each([anonymousSession, authenticated])("rejects a late session response %j instead of replacing the new identity's state", async oldState => {
    const client = new QueryClient(); let resolveOld;
    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; })));
    const previous = client.fetchQuery(sessionOptions(client)).catch(() => undefined);
    const next = { authenticated: true, user: { ...user, id: "26" } };
    await replaceSession(client, next);
    client.setQueryData(["private", "new-user"], "new-data");
    resolveOld(Response.json(oldState)); await previous;
    expect(client.getQueryData(sessionKey)).toEqual(next);
    expect(client.getQueryData(["private", "new-user"])).toBe("new-data"); client.clear();
  });

  it("a late authenticated response cannot restore the identity after confirmed logout", async () => {
    const client = new QueryClient(); let resolveOld;
    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; })));
    const previous = client.fetchQuery(sessionOptions(client)).catch(() => undefined);
    await replaceSession(client, anonymousSession);
    resolveOld(Response.json(authenticated)); await previous;
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession); client.clear();
  });

  it("a confirmed anonymous response removes cached data from an expired session", async () => {
    const client = new QueryClient();
    client.setQueryData(sessionKey, authenticated); client.setQueryData(["private", "profile"], "expired-data");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(anonymousSession)));
    const result = await sessionOptions(client).queryFn({ signal: new AbortController().signal });
    expect(result).toEqual(anonymousSession); expect(client.getQueryData(["private", "profile"])).toBeUndefined(); client.clear();
  });
});
