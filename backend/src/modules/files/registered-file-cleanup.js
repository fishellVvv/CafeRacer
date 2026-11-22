import { logger } from "../../logging/logger.js";

const unreferenced = `NOT EXISTS (SELECT 1 FROM public.establishment_images WHERE esi_fil_id=f.fil_id)
  AND NOT EXISTS (SELECT 1 FROM public.route_images WHERE rti_fil_id=f.fil_id)
  AND NOT EXISTS (SELECT 1 FROM public.event_images WHERE evi_fil_id=f.fil_id)
  AND NOT EXISTS (SELECT 1 FROM public.organized_ride_images WHERE ori_fil_id=f.fil_id)
  AND NOT EXISTS (SELECT 1 FROM public.merchandise_product_images WHERE mpi_fil_id=f.fil_id)
  AND NOT EXISTS (SELECT 1 FROM public.routes WHERE rte_fil_gpx_id=f.fil_id)`;
const minimumAge = 24 * 60 * 60 * 1000;

function eligible(metadata, pathname, now) {
  return metadata?.pathname === pathname && metadata.uploadedAt instanceof Date &&
    Number.isFinite(metadata.uploadedAt.getTime()) && Number.isFinite(now) &&
    now - metadata.uploadedAt.getTime() >= minimumAge &&
    typeof metadata.etag === "string" && metadata.etag !== "*" && /^[\x21-\x7e]{1,512}$/u.test(metadata.etag);
}

// Each DELETE is conditional. Foreign keys resolve races with associations without
// granting the application UPDATE privileges on immutable file metadata.
export async function cleanupRegisteredFiles({ pool, storage, execute = false, limit = 25, afterId = "0", now = () => Date.now(), log = logger }) {
  if (typeof execute !== "boolean" || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("Invalid cleanup options");
  if (typeof afterId !== "string" || !/^(0|[1-9]\d{0,18})$/u.test(afterId) || BigInt(afterId) > 9223372036854775807n) throw new Error("Invalid cleanup cursor");
  const counts = { examined: 0, eligible: 0, skipped: 0, metadataDeleted: 0, blobDeleted: 0, failed: 0, lastExaminedId: null };
  const { rows } = await pool.query(`SELECT f.fil_id, f.fil_storage_locator, f.fil_thumbnail_storage_locator FROM public.files f
    WHERE f.fil_id > $2 AND ${unreferenced} ORDER BY f.fil_id LIMIT $1`, [limit, afterId]);
  for (const file of rows) {
    counts.examined++;
    counts.lastExaminedId = file.fil_id;
    const locators = [file.fil_storage_locator];
    if (file.fil_thumbnail_storage_locator) locators.push(file.fil_thumbnail_storage_locator);
    let objects;
    try { objects = await Promise.all(locators.map(locator => storage.metadata(locator))); }
    catch { counts.failed++; log.warn({ event: "files.cleanup.metadata_failed" }); continue; }
    const instant = now();
    if (!objects.every((metadata, index) => eligible(metadata, locators[index], instant))) {
      counts.skipped++; log.warn({ event: "files.cleanup.ineligible_metadata" }); continue;
    }
    counts.eligible++;
    if (!execute) continue;
    const client = await pool.connect();
    let deleted = false;
    try {
      await client.query("BEGIN");
      const result = await client.query(`DELETE FROM public.files f WHERE f.fil_id=$1
        AND f.fil_storage_locator=$2 AND f.fil_thumbnail_storage_locator IS NOT DISTINCT FROM $3
        AND ${unreferenced} RETURNING f.fil_id`, [file.fil_id, file.fil_storage_locator, file.fil_thumbnail_storage_locator]);
      if (result.rowCount) { await client.query("COMMIT"); deleted = true; counts.metadataDeleted++; }
      else { await client.query("ROLLBACK"); counts.skipped++; }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      if (error.code === "23503") counts.skipped++;
      else { counts.failed++; log.warn({ event: "files.cleanup.database_failed" }); }
    } finally { client.release(); }
    if (!deleted) continue;
    for (const metadata of objects) {
      try { await storage.remove(metadata.pathname, metadata.etag); counts.blobDeleted++; }
      catch { counts.failed++; log.warn({ event: "files.cleanup.possible_orphan" }); }
    }
  }
  return counts;
}
