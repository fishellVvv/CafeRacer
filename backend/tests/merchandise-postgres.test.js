import { randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { startPublicApi } from "./support/public-api.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-241–243 with isolated PostgreSQL", () => {
  let db, api, primary, secondary, gpx;
  const marker = "merchandise-" + randomUUID();
  const ids = ["2", "10", "21", "22", "9007199254740993", "30", "31"];
  const images = [];

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    for (const [kind, id] of [["image", "9007199254740995"], ["image", "9007199254740996"], ["gpx", "9007199254740997"]]) {
      await db.owner.query(`INSERT INTO public.files
        (fil_id,fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,'internal-name',$4,123)`,
      [id, kind, marker + id, kind === "image" ? "image/png" : "application/gpx+xml"]);
      images.push(id);
    }
    [primary, secondary, gpx] = images;
    for (const [id, status, name, category, price] of [
      ["2", "published", "Camiseta Café", "clothing", "29.90"],
      ["10", "published", "CAMISETA Moto", "clothing", "0.01"],
      ["21", "published", "Gorra Café", "accessories", "14.00"],
      ["22", "published", "Parche 100%_moto", "complements", "12.50"],
      ["9007199254740993", "published", "Taza", "other", "9999999999.99"],
      ["30", "draft", "Camiseta borrador", "clothing", "5.00"],
      ["31", "withdrawn", "Camiseta retirada", "clothing", "5.00"],
    ]) {
      await db.owner.query(`INSERT INTO public.merchandise_products
        (mpr_id,mpr_publication_status,mpr_name,mpr_description,mpr_category,mpr_price_eur,mpr_features_description)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, status, name, "private-description-" + marker, category, price, "private-feature-" + marker]);
      if (status === "published") await db.owner.query(`INSERT INTO public.merchandise_product_images
        (mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,5)`, [id, primary]);
    }
    await db.owner.query(`INSERT INTO public.merchandise_product_images
      (mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ('2',$1,false,1)`, [secondary]);
    api = await startPublicApi(db.config.app);
  }, 20000);

  afterAll(async () => {
    try {
      await api?.close();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=ANY($1::bigint[])", [ids]);
        await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [images]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  });

  async function get(suffix = "", status = 200) {
    const response = await request(api.server).get("/api/v1/merchandise" + suffix).expect(status);
    expect(response.headers["content-type"]).toMatch(status === 200 ? /^application\/json/u : /^application\/problem\+json/u);
    return response.body;
  }

  it("returns only published products in numeric BIGINT order with exact public properties and decimal strings", async () => {
    const body = await get();
    expect(body).toEqual({ items: [
      { id: "2", name: "Camiseta Café", category: "clothing", priceEur: "29.90", primaryImageFileId: primary },
      { id: "10", name: "CAMISETA Moto", category: "clothing", priceEur: "0.01", primaryImageFileId: primary },
      { id: "21", name: "Gorra Café", category: "accessories", priceEur: "14.00", primaryImageFileId: primary },
      { id: "22", name: "Parche 100%_moto", category: "complements", priceEur: "12.50", primaryImageFileId: primary },
      { id: "9007199254740993", name: "Taza", category: "other", priceEur: "9999999999.99", primaryImageFileId: primary },
    ] });
    expect(JSON.stringify(body)).not.toContain(marker);
    expect(JSON.stringify(body)).not.toContain(secondary);
    expect(JSON.stringify(body)).not.toMatch(/internal-name|description|storage|publication/u);
  });

  it("searches literal partial names case-insensitively, trims surrounding whitespace and ignores descriptive fields", async () => {
    expect((await get("?search=%20%20mIsEt%20%20")).items.map(item => item.id)).toEqual(["2", "10"]);
    expect((await get("?search=caf%C3%A9")).items.map(item => item.id)).toEqual(["2", "21"]);
    expect((await get("?search=%25_")).items.map(item => item.id)).toEqual(["22"]);
    expect((await get("?search=%25")).items.map(item => item.id)).toEqual(["22"]);
    expect(await get("?search=private-description")).toEqual({ items: [] });
    expect(await get("?search=private-feature")).toEqual({ items: [] });
  });

  it("supports each category and combines filters with AND", async () => {
    for (const [category, expected] of [["clothing", ["2", "10"]], ["accessories", ["21"]],
      ["complements", ["22"]], ["other", ["9007199254740993"]]]) {
      expect((await get("?category=" + category)).items.map(item => item.id)).toEqual(expected);
    }
    expect((await get("?category=clothing&search=CAF%C3%89")).items.map(item => item.id)).toEqual(["2"]);
    expect(await get("?category=other&search=camiseta")).toEqual({ items: [] });
    expect(await get("?search=sin-coincidencias")).toEqual({ items: [] });
  });

  it("rejects invalid, repeated and unknown parameters before SQL", async () => {
    const query = vi.spyOn(api.pool, "query");
    try {
      for (const suffix of ["?search=", "?search=%20%09", "?search=%00", "?search=a&search=a",
        "?category=", "?category=all", "?category=clothing&category=other",
        "?price=1", "?page=1", "?__proto__=x", "?search=a&sort=id"]) {
        const body = await get(suffix, 400);
        expect(body).toMatchObject({ type: "about:blank", status: 400 });
        expect(body.errors.length).toBeGreaterThan(0);
        expect(body.errors.every(error => error.source === "query" && ["unknown_field", "invalid_value"].includes(error.code))).toBe(true);
      }
      expect(query).not.toHaveBeenCalled();
    } finally { query.mockRestore(); }
  });

  it("fails safely if a published product lacks a valid primary image", async () => {
    try {
      await db.owner.query("UPDATE public.merchandise_product_images SET mpi_is_primary=false WHERE mpi_mpr_id='10' AND mpi_fil_id=$1", [primary]);
      const missing = await get("?search=Moto&category=clothing", 500);
      expect(missing).toMatchObject({ type: "about:blank", status: 500 });
      expect(JSON.stringify(missing)).not.toMatch(/primary image|SELECT|storage|merchandise/u);
      await db.owner.query("UPDATE public.merchandise_product_images SET mpi_fil_id=$1,mpi_is_primary=true WHERE mpi_mpr_id='10' AND mpi_fil_id=$2", [gpx, primary]);
      expect(await get("?search=Moto&category=clothing", 500)).toEqual(missing);
    } finally {
      await db.owner.query("UPDATE public.merchandise_product_images SET mpi_fil_id=$1,mpi_is_primary=true WHERE mpi_mpr_id='10' AND mpi_fil_id=ANY($2::bigint[])", [primary, [primary, gpx]]);
    }
  });

  it("returns the exact detail and an ordered gallery whose primary is not first", async () => {
    const detail = await get("/2");
    expect(detail).toEqual({
      id: "2", name: "Camiseta Café", category: "clothing", priceEur: "29.90", primaryImageFileId: primary,
      description: "private-description-" + marker, sizesDescription: null, coloursDescription: null,
      featuresDescription: "private-feature-" + marker,
      images: [{ fileId: secondary, isPrimary: false, sortOrder: 1 }, { fileId: primary, isPrimary: true, sortOrder: 5 }],
    });
    expect(JSON.stringify(detail)).not.toContain(marker + primary);
    expect(JSON.stringify(detail)).not.toMatch(/internal-name|storage|publication|mime|size_bytes/u);
    const large = await get("/9007199254740993");
    expect(large).toMatchObject({ id: "9007199254740993", priceEur: "9999999999.99", primaryImageFileId: primary,
      sizesDescription: null, coloursDescription: null,
      images: [{ fileId: primary, isPrimary: true, sortOrder: 5 }] });
    expect(large.images.filter(image => image.isPrimary)[0].fileId).toBe(large.primaryImageFileId);
  });

  it("does not distinguish draft, withdrawn and nonexistent product details", async () => {
    const draft = await get("/30", 404), withdrawn = await get("/31", 404), missing = await get("/9223372036854775807", 404);
    expect(draft).toEqual(withdrawn); expect(withdrawn).toEqual(missing);
  });

  it("rejects invalid detail identifiers and query parameters before SQL", async () => {
    const query = vi.spyOn(api.pool, "query");
    try {
      for (const id of ["0", "01", "-1", "1.0", "9223372036854775808", "%FF"]) {
        const body = await get("/" + id, 400);
        expect(body.errors[0]).toMatchObject({ source: "path", field: "id" });
      }
      for (const suffix of ["?search=moto", "?category=clothing", "?__proto__=x"]) {
        const body = await get("/2" + suffix, 400);
        expect(body.errors[0]).toMatchObject({ source: "query", code: "unknown_field" });
      }
      expect(query).not.toHaveBeenCalled();
    } finally { query.mockRestore(); }
  });

  it("rejects a missing or non-image primary in a published detail without leaking details", async () => {
    try {
      await db.owner.query("UPDATE public.merchandise_product_images SET mpi_is_primary=false WHERE mpi_mpr_id='10' AND mpi_fil_id=$1", [primary]);
      const missing = await get("/10", 500);
      expect(missing).toMatchObject({ type: "about:blank", status: 500 });
      expect(JSON.stringify(missing)).not.toMatch(/gallery|primary|SELECT|storage|merchandise/u);
      await db.owner.query("UPDATE public.merchandise_product_images SET mpi_fil_id=$1,mpi_is_primary=true WHERE mpi_mpr_id='10' AND mpi_fil_id=$2", [gpx, primary]);
      expect(await get("/10", 500)).toEqual(missing);
    } finally {
      await db.owner.query("UPDATE public.merchandise_product_images SET mpi_fil_id=$1,mpi_is_primary=true WHERE mpi_mpr_id='10' AND mpi_fil_id=ANY($2::bigint[])", [primary, [primary, gpx]]);
    }
  });

  it("returns an empty collection when no products are published", async () => {
    try {
      await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='withdrawn' WHERE mpr_id=ANY($1::bigint[])", [ids.slice(0, 5)]);
      expect(await get()).toEqual({ items: [] });
      expect(await get("?category=clothing&search=camiseta")).toEqual({ items: [] });
    } finally {
      await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='published' WHERE mpr_id=ANY($1::bigint[])", [ids.slice(0, 5)]);
    }
  });
});
