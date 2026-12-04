// @vitest-environment node
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { startPublicFrontend } from "../support/public-frontend.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")(
  "I03.2 / IF-04–IF-05 through real Chrome, Express and PostgreSQL", () => {
    let db, frontend, fixtures, browser, fileId;
    const previousSecret = process.env.SESSION_SECRET;
    const marker = "i032-" + randomUUID();
    const ids = ["2", "10", "9007199254740993", "11", "12"];
    const pointIds = ["9007199254740995", "9007199254740996", "9007199254740997"];

    beforeAll(async () => {
      db = await new PostgresSandbox().open();
      expect(db.identity.version).toMatch(/^18\.6(?:\D|$)/u);
      fixtures = await db.load();
      const venue = fixtures.venues.full.est_id;
      fileId = (await db.owner.query(`INSERT INTO public.files
        (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
        VALUES ('gpx',$1,'private.gpx','application/gpx+xml',123) RETURNING fil_id`, [marker])).rows[0].fil_id;
      for (const [id, name, status] of [
        [ids[0], "Alfa", "published"], [ids[1], "alfa", "published"],
        [ids[2], "ALFA", "published"], [ids[3], "Borrador privado", "unpublished"],
        [ids[4], "Ruta retirada", "withdrawn"],
      ]) {
        await db.owner.query(`INSERT INTO public.routes
          (rte_id,rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_short_description,
           rte_full_description,rte_geographic_area,rte_approximate_distance,rte_estimated_duration,
           rte_offroad_percentage,rte_est_origin_id,rte_fil_gpx_id) OVERRIDING SYSTEM VALUE
          VALUES ($1,$2,'medium','circular',$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [id, name, status, id === ids[2] ? "Recorrido por la sierra" : null,
          id === ids[2] ? "Descripción completa de prueba" : null, id === ids[2] ? "Madrid" : null,
          id === ids[2] ? "123.45" : null, id === ids[2] ? 90 : null,
          id === ids[2] ? "12.5" : null, venue, id === ids[2] ? fileId : null]);
      }
      for (const [id, order, role, name, latitude, longitude, establishment] of [
        [pointIds[0], 30, "arrival", null, 41, -4, null],
        [pointIds[1], 10, "departure", "Salida", 40.416775, -3.703790, venue],
        [pointIds[2], 20, "intermediate", "Puerto", 40.5, -3.5, null],
      ]) {
        await db.owner.query(`INSERT INTO public.route_points
          (rpt_id,rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_name,rpt_latitude,rpt_longitude,rpt_est_id)
          OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [id, ids[2], order, role, name, latitude, longitude, establishment]);
      }
      process.env.SESSION_SECRET = randomBytes(48).toString("base64url");
      frontend = await startPublicFrontend(db.config.app);
      browser = await chromium.launch({ channel: "chrome", headless: true });
      process.stdout.write(`Isolated integration: ${db.identity.database}, ${db.identity.role}, PostgreSQL ${db.identity.version}, Chrome ${browser.version()}\n`);
    }, 20000);

    afterAll(async () => {
      try {
        await browser?.close();
        await frontend?.close();
        if (db?.before) {
          await db.owner.query("DELETE FROM public.route_points WHERE rpt_id=ANY($1::bigint[])", [pointIds]);
          await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [ids]);
          if (fileId) await db.owner.query("DELETE FROM public.files WHERE fil_id=$1", [fileId]);
          await db.cleanup();
          await db.clearRequestLimits();
          await db.verifyRestored();
        }
      } finally {
        if (previousSecret === undefined) delete process.env.SESSION_SECRET;
        else process.env.SESSION_SECRET = previousSecret;
        await db?.close();
      }
    });

    it.each([1440, 390])("checks the public journey and browser layout at %i px", async width => {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage(), errors = [], requests = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
      page.on("request", request => {
        if (new URL(request.url()).pathname.startsWith("/api/")) requests.push([request.method(), request.url()]);
      });
      async function checkLayout() {
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
      }
      try {
        await page.goto(frontend.origin);
        await page.getByRole("link", { name: "Iniciar sesión", exact: true, includeHidden: true }).waitFor({ state: "attached" });
        expect(await page.getByRole("region", { name: "Explora CafeRacer" }).getByRole("link", { name: "Explorar rutas", exact: true }).getAttribute("href")).toBe("/rutas");
        const navigation = page.getByRole("navigation", { name: "Navegación principal", includeHidden: true });
        expect(await navigation.getByRole("link", { name: "Rutas", includeHidden: true }).getAttribute("href")).toBe("/rutas");
        expect(await page.getByText(/^Próximamente/u).count()).toBe(0);
        await page.keyboard.press("Tab");
        expect(await page.getByRole("link", { name: "Saltar al contenido" }).evaluate(link => link === document.activeElement)).toBe(true);
        await page.keyboard.press("Enter");
        expect(await page.evaluate(() => document.activeElement.id)).toBe("contenido");
        const homeLink = page.getByRole("region", { name: "Explora CafeRacer" }).getByRole("link", { name: "Explorar rutas", exact: true });
        await homeLink.focus();
        expect(await homeLink.evaluate(link => getComputedStyle(link).outlineStyle)).not.toBe("none");
        await page.keyboard.press("Enter");
        const list = page.getByRole("list", { name: "Rutas publicadas" });
        await list.waitFor();
        expect(await list.locator("h3").allTextContents()).toEqual(["Alfa", "alfa", "ALFA"]);
        expect(await list.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href"))))
          .toEqual(ids.slice(0, 3).map(id => `/rutas/${id}`));
        expect(await page.getByText("Borrador privado").count()).toBe(0);
        expect(await page.getByText("Ruta retirada").count()).toBe(0);
        expect(await list.getByText("123,45 km").count()).toBe(1);
        expect(await list.getByText("1 h 30 min", { exact: true }).count()).toBe(1);
        await checkLayout();
        const detailLink = list.locator(`a[href="/rutas/${ids[2]}"]`);
        await detailLink.focus(); await page.keyboard.press("Enter");
        await page.getByRole("heading", { name: "ALFA", level: 1 }).waitFor();
        expect(new URL(page.url()).pathname).toBe(`/rutas/${ids[2]}`);
        expect(await page.getByText("Descripción completa de prueba").count()).toBe(1);
        const facts = page.getByRole("region", { name: "Datos de la ruta", exact: true });
        expect(await facts.getByText("Offroad", { exact: true }).count()).toBe(1);
        expect(await facts.getByText(/^12,5\s+%$/u).count()).toBe(1);
        const points = page.getByRole("region", { name: "Puntos del recorrido" }).getByRole("listitem");
        await expect.poll(() => points.count()).toBe(3);
        expect(await points.nth(0).textContent()).toContain("40.41678, -3.70379");
        expect(await points.nth(1).getByRole("heading", { name: "Puerto", exact: true }).count()).toBe(1);
        expect(await points.nth(1).getByText("Paso", { exact: true }).count()).toBe(1);
        expect(await points.nth(2).getByText("Llegada", { exact: true }).count()).toBe(1);
        const map = new URL(await page.getByRole("link", { name: /^Abrir en Google Maps/u }).getAttribute("href"));
        expect(map.searchParams.get("origin")).toBe("40.416775,-3.70379");
        expect(await page.getByRole("link", { name: /descargar/i }).count()).toBe(0);
        await expect.poll(() => page.getByRole("button", { name: "Descargar GPX", exact: true }).isEnabled()).toBe(true);
        await checkLayout();
        expect(await page.getByRole("link", { name: "Ver establecimiento", exact: true }).count()).toBe(0);
        await page.getByRole("link", { name: "Volver a rutas", exact: true }).click(); await list.waitFor();
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await navigation.getByRole("link", { name: "Rutas" }).click();
        await list.waitFor();
        await page.goto(`${frontend.origin}/rutas/${ids[0]}`);
        await page.getByRole("heading", { name: "Alfa", level: 1 }).waitFor();
        expect(await page.getByText("No hay puntos disponibles.").count()).toBe(1);
        const description = page.getByRole("region", { name: "El recorrido", exact: true });
        expect(await description.locator("p").allTextContents()).toEqual(["Descubre la ruta"]);
        expect(await page.getByRole("region", { name: "Descarga GPX" }).getByText("No hay archivo GPX asociado.", { exact: true }).count()).toBe(1);
        expect(await page.getByRole("button", { name: "Descargar GPX" }).count()).toBe(0);
        const hidden = [];
        for (const id of [ids[3], ids[4], "9223372036854775807"]) {
          const response = await context.request.get(`${frontend.origin}/api/v1/routes/${id}`);
          expect(response.status()).toBe(404);
          hidden.push(await response.json());
          await page.goto(`${frontend.origin}/rutas/${id}`);
          await page.getByRole("heading", { name: "Ruta no disponible", level: 1 }).waitFor();
        }
        expect(hidden[0]).toEqual(hidden[1]); expect(hidden[1]).toEqual(hidden[2]);
        const bodies = await Promise.all(["/api/v1/routes", `/api/v1/routes/${ids[2]}`].map(async path => {
          const response = await context.request.get(frontend.origin + path);
          expect(response.status()).toBe(200);
          return response.text();
        }));
        expect(JSON.stringify(bodies)).not.toMatch(new RegExp(`${marker}|private\\.gpx|rte_est_origin_id|rte_fil_gpx_id|rte_publication_status`));
        for (const [method, requestUrl] of requests) {
          const url = new URL(requestUrl);
          expect(method, requestUrl).toBe("GET");
          expect(url.origin, requestUrl).toBe(frontend.origin);
          // Home requests the unified agenda using API-187's explicit default.
          const expectedParameters = url.pathname === "/api/v1/activities" ? [["type", "all"]] : [];
          expect([...url.searchParams], requestUrl).toEqual(expectedParameters);
        }
        expect(await context.cookies()).toEqual([]);
        // Chrome reports expected 404 resource loads to the console; no other errors are permitted.
        expect(errors.filter(error => !/Failed to load resource: the server responded with a status of 404/u.test(error))).toEqual([]);
      } finally { await context.close(); }
    }, 45000);

    it("renders an empty persisted catalogue and recovers from an injected HTTP error", async () => {
      const context = await browser.newContext();
      const page = await context.newPage();
      try {
        await db.owner.query("UPDATE public.routes SET rte_publication_status='withdrawn' WHERE rte_id=ANY($1::bigint[])", [ids.slice(0, 3)]);
        await page.goto(`${frontend.origin}/rutas`);
        await page.getByText("Todavía no hay rutas publicadas.").waitFor();
        expect(await page.getByRole("alert").count()).toBe(0);
        await db.owner.query("UPDATE public.routes SET rte_publication_status='published' WHERE rte_id=ANY($1::bigint[])", [ids.slice(0, 3)]);
        await page.route("**/api/v1/routes", route => route.fulfill({ status: 503, contentType: "application/problem+json",
          body: JSON.stringify({ detail: "private-marker" }) }));
        await page.reload();
        await page.getByRole("alert").filter({ hasText: "No se ha podido cargar el catálogo" }).waitFor();
        expect(await page.getByText("private-marker").count()).toBe(0);
        await page.unroute("**/api/v1/routes");
        await page.getByRole("button", { name: "Reintentar" }).click();
        await page.getByRole("list", { name: "Rutas publicadas" }).waitFor();
      } finally {
        await db.owner.query("UPDATE public.routes SET rte_publication_status='published' WHERE rte_id=ANY($1::bigint[])", [ids.slice(0, 3)]);
        await context.close();
      }
    }, 30000);
  });
