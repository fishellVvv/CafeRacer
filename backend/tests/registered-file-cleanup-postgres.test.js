import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { cleanupRegisteredFiles } from "../src/modules/files/registered-file-cleanup.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("registered file cleanup", () => {
  let db, pool, est, route, event, ride, product;
  const files = [], marker = `cleanup-${randomUUID()}`, now = Date.parse("2026-11-12T12:00:00Z");
  const log = { warn: vi.fn() };
  const good = pathname => ({ pathname, uploadedAt: new Date(now - 86400000), etag: '"safe"' });
  async function file(kind = "image") {
    const path = `${marker}/${randomUUID()}`;
    const { rows: [row] } = await db.owner.query(`INSERT INTO public.files(fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ($1,$2,'test',$3,1) RETURNING fil_id`, [kind, path, kind === "image" ? "image/png" : "application/gpx+xml"]);
    files.push(row.fil_id); return { id: row.fil_id, path };
  }
  async function optimizedFile() {
    const prefix = `uploads/${randomUUID()}`;
    const path = `${prefix}/large.webp`, thumbnail = `${prefix}/thumbnail.webp`;
    const { rows: [row] } = await db.owner.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height,
       fil_thumbnail_storage_locator,fil_thumbnail_size_bytes,fil_thumbnail_width,fil_thumbnail_height)
      VALUES ('image',$1,'test','image/webp',1,2,2,$2,1,2,2) RETURNING fil_id`, [path, thumbnail]);
    files.push(row.fil_id); return { id: row.fil_id, path, thumbnail };
  }
  const run = (storage, options = {}) => cleanupRegisteredFiles({ pool, storage, now: () => now, log, ...options });
  async function clearFiles() {
    await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
    files.length = 0;
  }
  beforeAll(async () => {
    db = await new PostgresSandbox().open(); pool = new pg.Pool(db.config.app);
    est = (await db.owner.query("INSERT INTO public.establishments(est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'test',true,40,-3) RETURNING est_id", [marker])).rows[0].est_id;
    route = (await db.owner.query("INSERT INTO public.routes(rte_name,rte_difficulty,rte_route_type,rte_publication_status) VALUES ($1,'easy','linear','unpublished') RETURNING rte_id", [marker])).rows[0].rte_id;
    event = (await db.owner.query(`INSERT INTO public.events(evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,evt_publication_status,evt_cancelled)
      VALUES ($1,$2,'test',now()+interval '1 day',now()+interval '2 days','informational','unpublished',false) RETURNING evt_id`, [est, marker])).rows[0].evt_id;
    ride = (await db.owner.query(`INSERT INTO public.organized_rides(ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,ord_publication_status,ord_cancelled)
      VALUES ($1,$2,$3,'test',now()+interval '2 days',now()+interval '3 days',5,0,now(),now()+interval '1 day','unpublished',false) RETURNING ord_id`, [est, route, marker])).rows[0].ord_id;
    product = (await db.owner.query("INSERT INTO public.merchandise_products(mpr_name,mpr_description,mpr_category,mpr_price_eur) VALUES ($1,'test','clothing','12.30') RETURNING mpr_id", [marker])).rows[0].mpr_id;
  }, 30000);
  afterAll(async () => {
    try {
      await pool?.end();
      if (db?.before) {
        for (const [table, key, id] of [["establishment_images", "esi_est_id", est], ["route_images", "rti_rte_id", route],
          ["event_images", "evi_evt_id", event], ["organized_ride_images", "ori_ord_id", ride], ["merchandise_product_images", "mpi_mpr_id", product]]) {
          await db.owner.query(`DELETE FROM public.${table} WHERE ${key}=$1`, [id]);
        }
        await db.owner.query("UPDATE public.routes SET rte_fil_gpx_id=NULL WHERE rte_id=$1", [route]);
        await clearFiles();
        await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=$1", [ride]);
        await db.owner.query("DELETE FROM public.events WHERE evt_id=$1", [event]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=$1", [route]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=$1", [product]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [est]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  }, 30000);

  it("checks age, metadata, dry run, conditional deletion and post-commit failures", async () => {
    const rows = []; for (let i = 0; i < 8; i++) rows.push(await file());
    const values = [{ ...good(rows[0].path), uploadedAt: new Date(now - 86400001) }, { ...good(rows[1].path), uploadedAt: new Date(now - 86399999) },
      { ...good(rows[2].path), uploadedAt: undefined }, { ...good(rows[3].path), uploadedAt: new Date("invalid") },
      { ...good(rows[4].path), uploadedAt: new Date(now + 1) }, { ...good(rows[5].path), etag: "" },
      { ...good(rows[6].path), pathname: "other" }, null];
    const storage = { metadata: vi.fn(async path => {
      const value = values[rows.findIndex(row => row.path === path)]; if (!value) throw new Error("private"); return value;
    }), remove: vi.fn() };
    expect(await run(storage)).toMatchObject({ examined: 8, eligible: 1, skipped: 6, failed: 1, metadataDeleted: 0 });
    expect(await run(storage, { limit: 2, afterId: rows[0].id })).toMatchObject({ examined: 2, lastExaminedId: rows[2].id });
    expect(storage.remove).not.toHaveBeenCalled();
    storage.remove.mockImplementationOnce(async (path, tag) => {
      expect(path).toBe(rows[0].path); expect(tag).toBe('"safe"');
      expect((await db.owner.query("SELECT 1 FROM public.files WHERE fil_id=$1", [rows[0].id])).rowCount).toBe(0);
      throw new Error("ETag mismatch or private storage failure");
    });
    expect(await run(storage, { execute: true })).toMatchObject({ metadataDeleted: 1, blobDeleted: 0, failed: 2 });
    expect(log.warn).toHaveBeenCalledWith({ event: "files.cleanup.possible_orphan" });
    await clearFiles();
  });

  it("preserves every reference and only considers a file after its last unlink", async () => {
    const entries = [await optimizedFile()]; for (let i = 1; i < 6; i++) entries.push(await file(i === 5 ? "gpx" : "image"));
    const associations = [["establishment_images", "esi", "est_id", est], ["route_images", "rti", "rte_id", route],
      ["event_images", "evi", "evt_id", event], ["organized_ride_images", "ori", "ord_id", ride],
      ["merchandise_product_images", "mpi", "mpr_id", product]];
    for (const [i, [table, prefix, key, id]] of associations.entries()) await db.owner.query(
      `INSERT INTO public.${table}(${prefix}_${key},${prefix}_fil_id,${prefix}_is_primary,${prefix}_sort_order) VALUES ($1,$2,false,0)`, [id, entries[i].id]);
    await db.owner.query("UPDATE public.routes SET rte_fil_gpx_id=$1 WHERE rte_id=$2", [entries[5].id, route]);
    await db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,1)", [event, entries[0].id]);
    const storage = { metadata: vi.fn(good), remove: vi.fn() };
    expect((await run(storage, { execute: true })).examined).toBe(0);
    await db.owner.query("DELETE FROM public.establishment_images WHERE esi_est_id=$1", [est]);
    expect((await run(storage)).examined).toBe(0);
    await db.owner.query("DELETE FROM public.event_images WHERE evi_fil_id=$1", [entries[0].id]);
    const [optimized] = entries;
    storage.metadata.mockImplementation(pathname => pathname === optimized.thumbnail
      ? { ...good(pathname), uploadedAt: new Date(now - 86399999) } : good(pathname));
    expect(await run(storage, { execute: true })).toMatchObject({ skipped: 1, metadataDeleted: 0, blobDeleted: 0 });
    expect(storage.remove).not.toHaveBeenCalled();
    storage.metadata.mockImplementation(good);
    storage.remove.mockRejectedValueOnce(new Error("large WebP deletion failed"));
    expect(await run(storage, { execute: true })).toMatchObject({ metadataDeleted: 1, blobDeleted: 1, failed: 1 });
    expect(storage.remove.mock.calls).toEqual([[optimized.path, '"safe"'], [optimized.thumbnail, '"safe"']]);
    for (const [table, prefix, key, id] of associations) await db.owner.query(`DELETE FROM public.${table} WHERE ${prefix}_${key}=$1`, [id]);
    await db.owner.query("UPDATE public.routes SET rte_fil_gpx_id=NULL WHERE rte_id=$1", [route]);
    await clearFiles();
  });

  it("rechecks a new association and serializes competing cleaners", async () => {
    const a = await file();
    const storage = { metadata: vi.fn(async path => {
      await db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,0)", [event, a.id]);
      return good(path);
    }), remove: vi.fn() };
    expect(await run(storage, { execute: true })).toMatchObject({ metadataDeleted: 0, skipped: 1 });
    expect(storage.remove).not.toHaveBeenCalled();
    await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=$1", [event]);
    let waiting = 0, release;
    const both = new Promise(resolve => { release = resolve; });
    const concurrent = { metadata: vi.fn(async path => { if (++waiting === 2) release(); await both; return good(path); }), remove: vi.fn() };
    const results = await Promise.all([run(concurrent, { execute: true }), run(concurrent, { execute: true })]);
    expect(results.reduce((n, result) => n + result.metadataDeleted, 0)).toBe(1);
    expect(concurrent.remove).toHaveBeenCalledTimes(1);
    await expect(db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,0)", [event, a.id])).rejects.toMatchObject({ code: "23503" });
    await clearFiles();
  });

  it("retains a file when an uncommitted association wins the foreign key race", async () => {
    const a = await file();
    await db.owner.query("BEGIN");
    try {
      await db.owner.query("INSERT INTO public.event_images(evi_evt_id,evi_fil_id,evi_is_primary,evi_sort_order) VALUES ($1,$2,false,0)", [event, a.id]);
      const blocker = (await db.owner.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      const storage = { metadata: vi.fn(good), remove: vi.fn() };
      const cleanup = run(storage, { execute: true });
      let blocked = false;
      for (let i = 0; i < 100 && !blocked; i++) {
        const result = await db.application.query("SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))) AS blocked", [blocker]);
        blocked = result.rows[0].blocked;
        if (!blocked) await new Promise(resolve => setTimeout(resolve, 10));
      }
      expect(blocked).toBe(true);
      await db.owner.query("COMMIT");
      expect(await cleanup).toMatchObject({ metadataDeleted: 0, skipped: 1 });
      expect(storage.remove).not.toHaveBeenCalled();
    } finally {
      await db.owner.query("ROLLBACK");
      await db.owner.query("DELETE FROM public.event_images WHERE evi_evt_id=$1", [event]);
      await clearFiles();
    }
  });
});
