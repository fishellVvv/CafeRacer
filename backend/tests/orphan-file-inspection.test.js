import { describe, expect, it, vi } from "vitest";
import { inspectOrphanFiles, normalizeStoreId } from "../src/modules/files/orphan-file-inspection.js";

const storeId = "developmentstore", instant = Date.parse("2026-11-13T12:00:00Z");
const object = (id = 1) => {
  const pathname = `uploads/00000000-0000-4000-8000-${String(id).padStart(12, "0")}`;
  return { pathname, url: `https://${storeId}.private.blob.vercel-storage.com/${pathname}`, etag: '"version-1"', uploadedAt: new Date(instant - 86400000) };
};
function setup(items = [object()]) {
  const registered = new Set(), pool = { query: vi.fn(async (_, [pathname]) => ({ rows: [{ registered: registered.has(pathname) }] })) };
  const storage = { listObjects: vi.fn(async () => ({ items, hasMore: false })), metadata: vi.fn(async pathname => items.find(item => item.pathname === pathname)), remove: vi.fn() };
  const log = { warn: vi.fn() };
  return { registered, pool, storage, log, run: options => inspectOrphanFiles({ pool, storage, storeId, now: () => instant, log, ...options }) };
}
describe("orphan observation with simulated storage", () => {
  it("normalizes only the official prefix and uses the canonical hostname for scope checks", async () => {
    expect(normalizeStoreId("store_DevelopmentStore")).toBe("DevelopmentStore");
    expect(normalizeStoreId("DevelopmentStore")).toBe("DevelopmentStore");
    for (const value of ["store_store_id", "store_", "store_id\n", " store_id", "store_id/path"]) expect(normalizeStoreId(value)).toBeNull();
    const { run, storage } = setup();
    expect(await run({ storeId: "store_DevelopmentStore" })).toMatchObject({ unregisteredObserved: 1, outOfScope: 0, blobDeleted: 0 });
    expect(storage.remove).not.toHaveBeenCalled();
  });
  it("observes old unregistered objects without treating absence as permission to delete", async () => {
    const { run, storage, pool, log } = setup();
    expect(await run()).toMatchObject({ examined: 1, unregisteredObserved: 1, blockedByUnknownOperations: 1, blobDeleted: 0, failed: 0 });
    expect(storage.listObjects).toHaveBeenCalledWith(25); expect(storage.remove).not.toHaveBeenCalled();
    expect(pool.query).toHaveBeenCalledTimes(2); expect(pool.query.mock.calls.every(([sql]) => sql.startsWith("SELECT EXISTS"))).toBe(true);
    expect(log.warn).not.toHaveBeenCalled();
  });
  it("protects any registered row, whether referenced or not", async () => {
    const items = [object(1), object(2)], { run, registered, storage } = setup(items);
    for (const item of items) registered.add(item.pathname);
    expect(await run()).toMatchObject({ examined: 2, registered: 2, unregisteredObserved: 0 });
    expect(storage.metadata).not.toHaveBeenCalled(); expect(storage.remove).not.toHaveBeenCalled();
  });
  it("rechecks a registration completed between the first read and provider metadata", async () => {
    const item = object(), { run, registered, storage } = setup([item]);
    storage.metadata.mockImplementation(async () => { registered.add(item.pathname); return item; });
    expect(await run()).toMatchObject({ registered: 1, unregisteredObserved: 0 }); expect(storage.remove).not.toHaveBeenCalled();
  });
  it("skips recent objects, other stores, public URLs and paths outside the upload namespace", async () => {
    const items = [{ ...object(1), uploadedAt: new Date(instant - 86399999) },
      { ...object(2), url: object(2).url.replace(storeId, "otherstore") },
      { ...object(3), url: object(3).url.replace(".private.", ".public.") },
      { ...object(4), pathname: "other/resource" }, { ...object(5), pathname: object(5).pathname + "\n" },
      { ...object(6), url: object(6).url + "?other=1" }];
    const { run, storage, pool } = setup(items);
    expect(await run()).toMatchObject({ examined: 6, recent: 1, outOfScope: 5, unregisteredObserved: 0 });
    expect(pool.query).not.toHaveBeenCalled(); expect(storage.metadata).not.toHaveBeenCalled(); expect(storage.remove).not.toHaveBeenCalled();
  });
  it.each([{ uploadedAt: undefined }, { uploadedAt: "2026-11-11" }, { uploadedAt: new Date("invalid") },
    { uploadedAt: new Date(instant + 1) }, { etag: "*" }, { etag: "" }, { etag: "unsafe\n" }])("omits unverifiable inventory metadata", patch => {
    const { run, storage } = setup([{ ...object(), ...patch }]);
    return run().then(counts => { expect(counts).toMatchObject({ unverifiable: 1, unregisteredObserved: 0 }); expect(storage.remove).not.toHaveBeenCalled(); });
  });
  it.each([{ etag: '"version-2"' }, { uploadedAt: new Date(instant - 1000) }])("omits objects changed since inventory", async patch => {
    const { run, storage } = setup(); storage.metadata.mockResolvedValue({ ...object(), ...patch });
    expect(await run()).toMatchObject({ changed: 1, unregisteredObserved: 0 }); expect(storage.remove).not.toHaveBeenCalled();
  });
  it("does not trust missing or foreign HEAD metadata", async () => {
    const { run, storage } = setup(); storage.metadata.mockResolvedValue({ ...object(), url: "https://foreign.invalid/private-marker" });
    expect(await run()).toMatchObject({ unverifiable: 1 }); expect(storage.remove).not.toHaveBeenCalled();
  });
  it("bounds processing, reports remaining objects and never outputs locators or provider metadata", async () => {
    const { run, storage } = setup(); storage.listObjects.mockResolvedValue({ items: [object()], hasMore: true });
    const counts = await run({ limit: 1 }); expect(counts).toMatchObject({ examined: 1, hasMore: true });
    expect(storage.listObjects).toHaveBeenCalledWith(1);
    for (const value of [object().pathname, object().url, object().etag, storeId]) expect(JSON.stringify(counts)).not.toContain(value);
    storage.listObjects.mockResolvedValue({ items: [object(), object(2)], hasMore: false });
    expect(await run({ limit: 1 })).toMatchObject({ examined: 0, failed: 1 });
    expect(storage.remove).not.toHaveBeenCalled();
  });
  it("summarizes inventory, database and storage errors without leaking their messages", async () => {
    for (const stage of ["listObjects", "metadata", "database"]) {
      const { run, storage, pool, log } = setup();
      (stage === "database" ? pool.query : storage[stage]).mockRejectedValue(new Error("private-marker"));
      const counts = await run(); expect(counts.failed).toBe(1); expect(counts.unregisteredObserved).toBe(0);
      expect(JSON.stringify([counts, log.warn.mock.calls])).not.toContain("private-marker"); expect(storage.remove).not.toHaveBeenCalled();
    }
  });
  it("rejects invalid bounds and store identifiers before calling the provider", async () => {
    const { run, storage } = setup();
    for (const options of [{ limit: 0 }, { limit: 101 }, { limit: 1.5 }, { storeId: "../other" }, { now: () => NaN }]) await expect(run(options)).rejects.toThrow();
    expect(storage.listObjects).not.toHaveBeenCalled();
  });
});
