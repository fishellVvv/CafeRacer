import { randomUUID } from "node:crypto";
import process from "node:process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { startPublicApi } from "./support/public-api.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("API-162–167 with isolated PostgreSQL", () => {
  let db, api, establishmentId, fileId;
  const marker = "routes-" + randomUUID();
  const routeIds = ["9007199254740993", "10", "2", "11", "12"];
  const pointIds = ["9007199254740995", "9007199254740996", "9007199254740997"];

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    api = await startPublicApi(db.config.app);
    establishmentId = (await db.owner.query(`INSERT INTO public.establishments
      (est_trade_name,est_address,est_active,est_latitude,est_longitude)
      VALUES ($1,'Fixture',true,41,-4) RETURNING est_id`, [marker])).rows[0].est_id;
    fileId = (await db.owner.query(`INSERT INTO public.files
      (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
      VALUES ('gpx',$1,'private.gpx','application/gpx+xml',123) RETURNING fil_id`, [marker])).rows[0].fil_id;
    for (const [id, name, status] of [
      [routeIds[0], "ALFA", "published"], [routeIds[1], "alfa", "published"],
      [routeIds[2], "Alfa", "published"], [routeIds[3], "Borrador", "unpublished"],
      [routeIds[4], "Retirada", "withdrawn"],
    ]) {
      await db.owner.query(`INSERT INTO public.routes
        (rte_id,rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_short_description,
         rte_full_description,rte_geographic_area,rte_approximate_distance,rte_estimated_duration,
         rte_offroad_percentage,rte_est_origin_id,rte_fil_gpx_id) OVERRIDING SYSTEM VALUE
        VALUES ($1,$2,'medium','circular',$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, name, status, id === routeIds[0] ? "Breve" : null, id === routeIds[0] ? "Completa" : null,
        id === routeIds[0] ? "Madrid" : null, id === routeIds[0] ? "123.45" : null,
        id === routeIds[0] ? 90 : null, id === routeIds[0] ? "12.50" : null,
        establishmentId, id === routeIds[0] ? fileId : null]);
    }
    for (const [id, order, role, name, latitude, longitude, venue] of [
      [pointIds[0], 30, "arrival", null, "-90", "180", null],
      [pointIds[1], 10, "departure", "Salida", "40.416775", "-3.703790", establishmentId],
      [pointIds[2], 20, "intermediate", "Paso", "40.5", "-3.5", establishmentId],
    ]) {
      await db.owner.query(`INSERT INTO public.route_points
        (rpt_id,rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_name,rpt_latitude,rpt_longitude,rpt_est_id)
        OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, routeIds[0], order, role, name, latitude, longitude, venue]);
    }
  });

  afterAll(async () => {
    try {
      await api?.close();
      if (db?.before) {
        await db.owner.query("DELETE FROM public.route_points WHERE rpt_id=ANY($1::bigint[])", [pointIds]);
        await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [routeIds]);
        if (fileId) await db.owner.query("DELETE FROM public.files WHERE fil_id=$1", [fileId]);
        if (establishmentId) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [establishmentId]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  });

  it("returns published summaries ordered case-insensitively with numerical BIGINT ties and exact fields", async () => {
    const response = await request(api.server).get("/api/v1/routes").expect(200).expect("Content-Type", /application\/json/u);
    expect(response.body).toEqual({ items: [
      { id: "2", name: "Alfa", shortDescription: null, geographicArea: null, approximateDistanceKm: null,
        estimatedDurationMinutes: null, difficulty: "medium", routeType: "circular", offroadPercentage: null, hasGpx: false },
      { id: "10", name: "alfa", shortDescription: null, geographicArea: null, approximateDistanceKm: null,
        estimatedDurationMinutes: null, difficulty: "medium", routeType: "circular", offroadPercentage: null, hasGpx: false },
      { id: routeIds[0], name: "ALFA", shortDescription: "Breve", geographicArea: "Madrid", approximateDistanceKm: 123.45,
        estimatedDurationMinutes: 90, difficulty: "medium", routeType: "circular", offroadPercentage: 12.5, hasGpx: true },
    ] });
  });

  it("returns exactly the detailed representation and ordered point coordinates independent of the establishment", async () => {
    const { body } = await request(api.server).get(`/api/v1/routes/${routeIds[0]}`).expect(200);
    expect(body).toEqual({ id: routeIds[0], name: "ALFA", shortDescription: "Breve", geographicArea: "Madrid",
      approximateDistanceKm: 123.45, estimatedDurationMinutes: 90, difficulty: "medium", routeType: "circular",
      offroadPercentage: 12.5, hasGpx: true, fullDescription: "Completa", points: [
        { id: pointIds[1], sortOrder: 10, role: "departure", name: "Salida", latitude: 40.416775, longitude: -3.70379, establishmentId },
        { id: pointIds[2], sortOrder: 20, role: "intermediate", name: "Paso", latitude: 40.5, longitude: -3.5, establishmentId },
        { id: pointIds[0], sortOrder: 30, role: "arrival", name: null, latitude: -90, longitude: 180, establishmentId: null },
      ] });
    expect((await request(api.server).get("/api/v1/routes/2").expect(200)).body).toMatchObject({ fullDescription: null, points: [] });
    expect(JSON.stringify(body)).not.toContain(marker);
  });

  it("does not distinguish unpublished, withdrawn and missing routes", async () => {
    const responses = await Promise.all(["11", "12", "9223372036854775807"].map(id =>
      request(api.server).get(`/api/v1/routes/${id}`).expect(404).expect("Content-Type", /application\/problem\+json/u)));
    expect(responses[0].body).toEqual(responses[1].body);
    expect(responses[1].body).toEqual(responses[2].body);
  });

  it("validates canonical IDs and rejects every unsupported query before SQL", async () => {
    const query = vi.spyOn(api.pool, "query");
    try {
      for (const id of ["0", "01", "-1", "1.0", "9223372036854775808", "%FF"]) {
        const response = await request(api.server).get(`/api/v1/routes/${id}`).expect(400);
        expect(response.headers["content-type"]).toMatch(/application\/problem\+json/u);
        expect(response.body.errors[0]).toMatchObject({ source: "path", field: "id" });
      }
      for (const suffix of ["?page=1", "?search=alfa", "?sort=name", "?status=published", "?__proto__=x"]) {
        for (const path of ["/api/v1/routes", "/api/v1/routes/2"]) {
          const response = await request(api.server).get(path + suffix).expect(400);
          expect(response.body.errors[0]).toMatchObject({ source: "query", code: "unknown_field" });
        }
      }
      expect(query).not.toHaveBeenCalled();
    } finally { query.mockRestore(); }
  });

  it("returns an empty items collection when there are no published routes", async () => {
    try {
      await db.owner.query("UPDATE public.routes SET rte_publication_status='withdrawn' WHERE rte_id=ANY($1::bigint[])", [routeIds]);
      expect((await request(api.server).get("/api/v1/routes").expect(200)).body).toEqual({ items: [] });
    } finally {
      await db.owner.query("UPDATE public.routes SET rte_publication_status='published' WHERE rte_id=ANY($1::bigint[])", [routeIds.slice(0, 3)]);
    }
  });
});
