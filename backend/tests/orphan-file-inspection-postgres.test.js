import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { inspectOrphanFiles } from "../src/modules/files/orphan-file-inspection.js";
import { verifyLocalInspectionTarget } from "../src/modules/files/cleanup-registered-cli.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("orphan observation with isolated PostgreSQL and simulated storage", () => {
  let db, pool, route;
  const ids = [], storeId = "developmentstore", instant = Date.parse("2026-11-13T12:00:00Z");
  const object = () => {
    const pathname = `uploads/${randomUUID()}`;
    return { pathname, url: `https://${storeId}.private.blob.vercel-storage.com/${pathname}`, uploadedAt: new Date(instant - 86400000), etag: '"safe"' };
  };
  async function insert(item) {
    const { rows: [row] } = await db.owner.query(`INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ('image',$1,'test','image/png',1) RETURNING fil_id`, [item.pathname]);
    ids.push(row.fil_id); return row.fil_id;
  }
  function setup(items) {
    const storage = { listObjects: vi.fn(async () => ({ items, hasMore: false })), metadata: vi.fn(async pathname => items.find(item => item.pathname === pathname)), remove: vi.fn() };
    return { storage, run: () => inspectOrphanFiles({ pool, storage, storeId, now: () => instant, log: { warn: vi.fn() } }) };
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); pool = new pg.Pool({ ...db.config.app, options: "-c default_transaction_read_only=on" });
    route = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ($1,'easy','linear','unpublished') RETURNING rte_id", [`orphan-inspection-${randomUUID()}`])).rows[0].rte_id;
  }, 30000);
  afterAll(async () => {
    try {
      await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK");
        if (route) await db.owner.query("DELETE FROM public.route_images WHERE rti_rte_id=$1", [route]);
        if (ids.length) await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [ids]);
        if (route) await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [route]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  }, 30000);
  it("uses a read-only inspection session and rejects the isolated test database as a Development CLI target", async () => {
    const { rows: [identity] } = await pool.query("SELECT current_database() AS database, current_setting('transaction_read_only') = 'on' AS read_only");
    expect(identity).toEqual({ database: "caferacer_test", read_only: true });
    await expect(verifyLocalInspectionTarget(pool)).rejects.toThrow("does not match");
  });
  it("preserves referenced registrations and observes unregistered objects without deleting bytes", async () => {
    const pair = object();
    const variant = name => ({ ...pair, pathname: `${pair.pathname}/${name}.webp`, url: `${pair.url}/${name}.webp` });
    const large = variant("large"), thumbnail = variant("thumbnail"), orphan = object();
    const { rows: [{ fil_id: id }] } = await db.owner.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height,
       fil_thumbnail_storage_locator,fil_thumbnail_size_bytes,fil_thumbnail_width,fil_thumbnail_height)
      VALUES ('image',$1,'test','image/webp',1,2,2,$2,1,2,2) RETURNING fil_id`, [large.pathname, thumbnail.pathname]);
    ids.push(id);
    await db.owner.query("INSERT INTO public.route_images(rti_rte_id,rti_fil_id,rti_is_primary,rti_sort_order) VALUES ($1,$2,false,0)", [route, id]);
    const { run, storage } = setup([large, thumbnail, orphan]);
    expect(await run()).toMatchObject({ registered: 2, unregisteredObserved: 1, blockedByUnknownOperations: 1, blobDeleted: 0 });
    expect(storage.remove).not.toHaveBeenCalled(); expect(storage.metadata).toHaveBeenCalledTimes(1);
    expect((await db.owner.query("SELECT 1 FROM public.route_images WHERE rti_fil_id=$1", [id])).rowCount).toBe(1);
  });
  it("cannot mistake an invisible uncommitted registration for proof of safe deletion", async () => {
    const pending = object(), { run, storage } = setup([pending]);
    await db.owner.query("BEGIN");
    try {
      await insert(pending);
      expect(await run()).toMatchObject({ registered: 0, unregisteredObserved: 1, blockedByUnknownOperations: 1 });
      expect(storage.remove).not.toHaveBeenCalled(); await db.owner.query("COMMIT");
      expect(await run()).toMatchObject({ registered: 1, unregisteredObserved: 0 });
    } finally { await db.owner.query("ROLLBACK"); }
  });
  it("revalidates a registration committed between the two reads", async () => {
    const pending = object(), { run, storage } = setup([pending]);
    await db.owner.query("BEGIN");
    try {
      await insert(pending); storage.metadata.mockImplementation(async () => { await db.owner.query("COMMIT"); return pending; });
      expect(await run()).toMatchObject({ registered: 1, unregisteredObserved: 0 }); expect(storage.remove).not.toHaveBeenCalled();
    } finally { await db.owner.query("ROLLBACK"); }
  });
});
