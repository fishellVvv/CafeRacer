import { logger } from "../../logging/logger.js";

const minimumAge = 24 * 60 * 60 * 1000;
const managedPath = /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:\/(?:large|thumbnail)\.webp)?(?![\s\S])/u;
export function normalizeStoreId(value) {
  if (typeof value !== "string") return null;
  const id = value.startsWith("store_") ? value.slice("store_".length) : value;
  return /^[A-Za-z0-9]{1,63}(?![\s\S])/u.test(id) ? id : null;
}

function inScope(object, storeId) {
  if (!object || typeof object.pathname !== "string" || !managedPath.test(object.pathname) || typeof object.url !== "string") return false;
  // Require the canonical private URL, with no credentials, query, encoding or alternate origin.
  return object.url === `https://${storeId.toLowerCase()}.private.blob.vercel-storage.com/${object.pathname}`;
}
function verifiable(object, now) {
  return object.uploadedAt instanceof Date && Number.isFinite(object.uploadedAt.getTime()) && object.uploadedAt.getTime() <= now &&
    typeof object.etag === "string" && object.etag !== "*" && /^[\x21-\x7e]{1,512}(?![\s\S])/u.test(object.etag);
}

// Observation only. Uploads currently run outside a PostgreSQL transaction, so
// absence in files (even rechecked) cannot prove absence of an in-flight upload.
export async function inspectOrphanFiles({ pool, storage, storeId, limit = 25, now = () => Date.now(), log = logger }) {
  const instant = now();
  storeId = normalizeStoreId(storeId);
  if (!storeId || !Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isFinite(instant)) throw new Error("Invalid inspection options");
  const counts = { examined: 0, registered: 0, unregisteredObserved: 0, outOfScope: 0, recent: 0, unverifiable: 0, changed: 0,
    blockedByUnknownOperations: 0, blobDeleted: 0, failed: 0, hasMore: false };
  let page;
  try {
    page = await storage.listObjects(limit);
    if (!Array.isArray(page?.items) || page.items.length > limit || typeof page.hasMore !== "boolean") throw new Error("Invalid storage page");
  } catch { counts.failed++; log.warn({ event: "files.orphans.list_failed" }); return counts; }
  counts.hasMore = page.hasMore;
  const registered = async pathname => {
    const { rows } = await pool.query(`SELECT EXISTS (SELECT 1 FROM public.files
      WHERE fil_storage_locator=$1 OR fil_thumbnail_storage_locator=$1) AS registered`, [pathname]);
    if (rows.length !== 1 || typeof rows[0].registered !== "boolean") throw new Error("Invalid registry response");
    // Any matching row is protected, including inconsistent metadata. References
    // use its file ID through foreign keys; the orphan inspector never removes it.
    return rows[0].registered;
  };
  for (const object of page.items) {
    counts.examined++;
    if (!inScope(object, storeId)) { counts.outOfScope++; continue; }
    if (!verifiable(object, instant)) { counts.unverifiable++; continue; }
    if (instant - object.uploadedAt.getTime() < minimumAge) { counts.recent++; continue; }
    try {
      if (await registered(object.pathname)) { counts.registered++; continue; }
      const metadata = await storage.metadata(object.pathname);
      if (!inScope(metadata, storeId) || !verifiable(metadata, instant)) { counts.unverifiable++; continue; }
      if (metadata.etag !== object.etag || metadata.uploadedAt.getTime() !== object.uploadedAt.getTime()) { counts.changed++; continue; }
      if (await registered(object.pathname)) { counts.registered++; continue; }
      counts.unregisteredObserved++;
      counts.blockedByUnknownOperations++;
    } catch { counts.failed++; log.warn({ event: "files.orphans.observation_failed" }); }
  }
  return counts;
}
