// @vitest-environment node
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { startPublicFrontend } from "../support/public-frontend.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")(
  "I03.3 / IF-06–IF-08 with real Chrome, Express and PostgreSQL", () => {
    let db, frontend, browser, fixtures, file, starts, ends, ongoingStart, ongoingEnd, pastStart, pastEnd;
    const previousSecret = process.env.SESSION_SECRET, marker = "private-i033-" + randomUUID();
    const eventIds = ["1", "2", "10", "9007199254740993", "11", "12"];
    const rideIds = ["2", "10", "11", "12"], routeIds = ["9007199254740994", "9"];
    const pointIds = ["9007199254740995", "9007199254740996"], users = [], reservations = [];

    beforeAll(async () => {
      db = await new PostgresSandbox().open(); fixtures = await db.load();
      const venue = fixtures.venues.full.est_id;
      const dates = (await db.owner.query(`SELECT extract(year FROM statement_timestamp())::int + 2 AS future_year,
        date_trunc('second',statement_timestamp()) - interval '1 hour' AS ongoing_start,
        date_trunc('second',statement_timestamp()) + interval '1 hour' AS ongoing_end,
        date_trunc('second',statement_timestamp()) - interval '2 days' AS past_start,
        date_trunc('second',statement_timestamp()) - interval '1 day' AS past_end`)).rows[0];
      starts = `${dates.future_year}-07-01T10:00:00.000Z`;
      ends = `${dates.future_year}-07-01T12:00:00.000Z`;
      ({ ongoing_start: ongoingStart, ongoing_end: ongoingEnd, past_start: pastStart, past_end: pastEnd } = dates);
      file = (await db.owner.query(`INSERT INTO public.files
        (fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes)
        VALUES ('gpx',$1,'private-i033.gpx','application/gpx+xml',123) RETURNING fil_id`, [marker])).rows[0].fil_id;
      for (const [id, name, status, gpx] of [[routeIds[0], "Ruta privada", "unpublished", file], [routeIds[1], "Ruta pública", "published", null]]) {
        await db.owner.query(`INSERT INTO public.routes
          (rte_id,rte_name,rte_difficulty,rte_route_type,rte_publication_status,rte_fil_gpx_id)
          OVERRIDING SYSTEM VALUE VALUES ($1,$2,'easy','linear',$3,$4)`, [id, name, status, gpx]);
      }
      for (const [id, order, role, name] of [[pointIds[0], 30, "arrival", "Fin"], [pointIds[1], 10, "departure", "Inicio"]]) {
        await db.owner.query(`INSERT INTO public.route_points
          (rpt_id,rpt_rte_id,rpt_sort_order,rpt_point_role,rpt_name,rpt_latitude,rpt_longitude)
          OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,40,-3)`, [id, routeIds[0], order, role, name]);
      }
      for (const [id, title, mode, status, cancelled, start, end] of [
        ["1", "Evento en curso", "informational", "published", false, ongoingStart, ongoingEnd],
        ["2", "Evento informativo", "informational", "published", false, starts, ends],
        ["10", "Evento reservable", "registered_users", "published", false, starts, ends],
        [eventIds[3], "Evento cancelado", "informational", "published", true, starts, ends],
        ["11", "Evento finalizado", "informational", "published", false, pastStart, pastEnd],
        ["12", "Evento privado", "informational", "unpublished", false, starts, ends],
      ]) {
        const reservable = mode !== "informational";
        await db.owner.query(`INSERT INTO public.events
          (evt_id,evt_est_id,evt_title,evt_description,evt_starts_at,evt_expected_end_at,evt_access_mode,
           evt_publication_status,evt_cancelled,evt_capacity,evt_credit_cost,evt_registration_starts_at,evt_registration_ends_at)
          OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,'Descripción pública',$4,$5,$6,$7,$8,$9,$10,
            CASE WHEN $9::integer IS NULL THEN NULL ELSE $4::timestamptz - interval '2 days' END,
            CASE WHEN $9::integer IS NULL THEN NULL ELSE $4::timestamptz - interval '1 day' END)`,
        [id, venue, title, start, end, mode, status, cancelled, reservable ? 3 : null, reservable ? 8 : null]);
      }
      for (const [id, title, status, cancelled, start, end] of [
        ["2", "Salida organizada", "published", false, starts, ends],
        ["10", "Salida cancelada", "published", true, starts, ends],
        ["11", "Salida finalizada", "published", false, pastStart, pastEnd],
        ["12", "Salida retirada", "withdrawn", false, starts, ends],
      ]) {
        await db.owner.query(`INSERT INTO public.organized_rides
          (ord_id,ord_est_id,ord_rte_id,ord_title,ord_meeting_point,ord_starts_at,ord_expected_end_at,
           ord_capacity,ord_credit_cost,ord_registration_starts_at,ord_registration_ends_at,
           ord_publication_status,ord_cancelled,ord_participation_conditions)
          OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,'Puerta principal',$5,$6,2,6,
           $5::timestamptz - interval '2 days',$5::timestamptz - interval '1 day',$7,$8,'Llevar casco')`,
        [id, venue, routeIds[0], title, start, end, status, cancelled]);
      }
      for (const suffix of ["one", "two"]) {
        users.push((await db.owner.query(`INSERT INTO public.users
          (usr_name,usr_last_name,usr_phone,usr_email,usr_password_hash)
          VALUES ('Privado','Ejemplo','123',$1,'private-hash') RETURNING usr_id`, [marker + suffix + "@example.test"])).rows[0].usr_id);
      }
      for (const [column, id] of [["rsv_evt_id", "10"], ["rsv_ord_id", "2"]]) {
        for (const [user, status] of [[users[0], "confirmed"], [users[1], "cancelled"]]) {
          const row = (await db.owner.query(`INSERT INTO public.reservations
            (rsv_usr_id,${column},rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin)
            VALUES ($1,$2,$3,'2020-01-01T00:00:00Z',$4,0,
              CASE WHEN $4='cancelled' THEN '2020-01-02T00:00:00Z'::timestamptz END,
              CASE WHEN $4='cancelled' THEN 'resource_cancellation' END) RETURNING rsv_id`, [user, id, venue, status])).rows[0];
          reservations.push(row.rsv_id);
        }
      }
      process.env.SESSION_SECRET = randomBytes(48).toString("base64url");
      frontend = await startPublicFrontend(db.config.app);
      browser = await chromium.launch({ channel: "chrome", headless: true });
      process.stdout.write(`Isolated integration: ${db.identity.database}, ${db.identity.role}, PostgreSQL ${db.identity.version}, Chrome ${browser.version()}\n`);
    }, 20000);

    afterAll(async () => {
      try {
        await browser?.close(); await frontend?.close();
        if (db?.before) {
          await db.owner.query("DELETE FROM public.reservations WHERE rsv_id=ANY($1::bigint[])", [reservations]);
          await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
          await db.owner.query("DELETE FROM public.organized_rides WHERE ord_id=ANY($1::bigint[])", [rideIds]);
          await db.owner.query("DELETE FROM public.events WHERE evt_id=ANY($1::bigint[])", [eventIds]);
          await db.owner.query("DELETE FROM public.route_points WHERE rpt_id=ANY($1::bigint[])", [pointIds]);
          await db.owner.query("DELETE FROM public.routes WHERE rte_id=ANY($1::bigint[])", [routeIds]);
          if (file) await db.owner.query("DELETE FROM public.files WHERE fil_id=$1", [file]);
          await db.cleanup(); await db.clearRequestLimits(); await db.verifyRestored();
        }
      } finally {
        if (previousSecret === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = previousSecret;
        await db?.close();
      }
    });

    it.each([1440, 390])("checks real public navigation, data and layout at %i px", async width => {
      const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: "America/New_York" });
      const page = await context.newPage(), errors = [], requests = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
      page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) requests.push(request); });
      let releaseSession;
      const gate = new Promise(resolve => { releaseSession = resolve; });
      await page.route("**/api/v1/auth/session", async route => {
        const response = await route.fetch(); await gate; await route.fulfill({ response }).catch(() => {});
      });
      async function inspectLayout() {
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
      }
      try {
        await page.goto(frontend.origin);
        expect(await page.getByRole("link", { name: "Ver agenda", exact: true }).getAttribute("href")).toBe("/agenda");
        const navigation = page.getByRole("navigation", { name: "Navegación principal", includeHidden: true });
        expect(await navigation.getByRole("link", { name: "Agenda", includeHidden: true }).getAttribute("href")).toBe("/agenda");
        await page.keyboard.press("Tab");
        expect(await page.getByRole("link", { name: "Saltar al contenido" }).evaluate(link => link === document.activeElement)).toBe(true);
        await page.keyboard.press("Enter"); expect(await page.evaluate(() => document.activeElement.id)).toBe("contenido");
        const homeLink = page.getByRole("link", { name: "Ver agenda", exact: true });
        await homeLink.focus(); expect(await homeLink.evaluate(link => getComputedStyle(link).outlineStyle)).not.toBe("none");
        await page.keyboard.press("Enter");
        const list = page.getByRole("list", { name: "Actividades" }); await list.waitFor();
        const beforeSession = requests.filter(request => new URL(request.url()).pathname === "/api/v1/activities").length;
        releaseSession();
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await page.getByRole("link", { name: "Iniciar sesión", exact: true }).waitFor();
        expect(requests.filter(request => new URL(request.url()).pathname === "/api/v1/activities").length).toBe(beforeSession);
        expect(await list.locator("h3").allTextContents()).toEqual(["Evento en curso", "Evento informativo", "Evento reservable",
          "Evento cancelado", "Salida organizada", "Salida cancelada"]);
        expect(await list.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href")))).toEqual([
          "/agenda/eventos/1", "/agenda/eventos/2", "/agenda/eventos/10", `/agenda/eventos/${eventIds[3]}`,
          "/agenda/salidas/2", "/agenda/salidas/10"]);
        expect(await list.getByText(/Cancelada/u).count()).toBe(2);
        expect(await page.getByText("Evento finalizado").count()).toBe(0);
        expect(await list.locator(`time[datetime="${starts}"]`).first().textContent()).toMatch(/12:00/u);
        await inspectLayout();
        await page.getByLabel("Tipo de actividad").selectOption("events");
        await page.getByRole("link", { name: "Ver evento: Evento reservable" }).waitFor();
        expect(await list.locator("h3").count()).toBe(4);
        await page.getByLabel("Tipo de actividad").selectOption("rides");
        await page.getByRole("link", { name: "Ver salida: Salida organizada" }).waitFor();
        expect(await list.locator("h3").count()).toBe(2);
        await page.getByRole("link", { name: "Ver salida: Salida organizada" }).click();
        await page.getByRole("heading", { name: "Salida organizada", level: 1 }).waitFor();
        expect(await page.getByText("Puerta principal").count()).toBe(1);
        expect(await page.getByText("Llevar casco").count()).toBe(1);
        expect(await page.locator("ol h3").allTextContents()).toEqual(["Salida · Inicio", "Llegada · Fin"]);
        expect(await page.getByRole("heading", { name: "Recorrido · Ruta privada" }).count()).toBe(1);
        expect(await page.getByRole("link", { name: /Ruta privada/u }).count()).toBe(0);
        expect(await page.locator("dt").filter({ hasText: "Plazas disponibles" }).locator("..").locator("dd").textContent()).toBe("1");
        expect(await page.getByText(/no garantizan una reserva/u).count()).toBe(1);
        expect(await page.getByRole("button", { name: /reservar/i }).count()).toBe(0);
        expect(await page.getByRole("button", { name: "Descargar GPX" }).isEnabled()).toBe(true);
        expect(await page.getByRole("link", { name: /descargar/i }).count()).toBe(0);
        await inspectLayout();
        await page.getByRole("link", { name: "← Volver a agenda" }).click(); await list.waitFor();
        await page.getByRole("link", { name: "Ver evento: Evento reservable" }).click();
        await page.getByRole("heading", { name: "Evento reservable", level: 1 }).waitFor();
        expect(await page.getByText("Usuarios registrados").count()).toBe(1);
        expect(await page.getByText("8 créditos").count()).toBe(1);
        expect(await page.locator("dt").filter({ hasText: "Plazas disponibles" }).locator("..").locator("dd").textContent()).toBe("2");
        expect(await page.getByText("Inscripción desde").count()).toBe(1);
        await inspectLayout();
        await page.getByRole("link", { name: "← Volver a agenda" }).click(); await list.waitFor();
        await page.getByRole("link", { name: "Ver evento: Evento informativo" }).click();
        await page.getByText("Informativo", { exact: true }).waitFor();
        expect(await page.getByRole("heading", { name: "Condiciones de inscripción" }).count()).toBe(0);
        await page.goto(`${frontend.origin}/agenda/eventos/11`);
        await page.getByText("Actividad finalizada").waitFor();
        await page.goto(`${frontend.origin}/agenda/salidas/11`);
        await page.getByText("Actividad finalizada").waitFor();
        await page.goto(`${frontend.origin}/agenda/eventos/${eventIds[3]}`);
        await page.getByText("Actividad cancelada").waitFor();
        const apiBodies = await Promise.all(["/api/v1/activities", "/api/v1/events/10", "/api/v1/organized-rides/2"].map(async path => {
          const response = await context.request.get(frontend.origin + path); expect(response.status()).toBe(200); return response.text();
        }));
        expect(JSON.stringify(apiBodies)).not.toMatch(new RegExp(`${marker}|private-i033\\.gpx|private-hash|@example\\.test|publication_status|rsv_usr`));
        expect((await context.request.get(`${frontend.origin}/api/v1/routes/${routeIds[0]}`)).status()).toBe(404);
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await navigation.getByRole("link", { name: "Establecimientos" }).click();
        await page.getByRole("list", { name: "Establecimientos" }).waitFor();
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await navigation.getByRole("link", { name: "Rutas" }).click();
        await page.getByRole("link", { name: "Ver ruta: Ruta pública" }).waitFor();
        expect(requests.filter(request => new URL(request.url()).pathname === "/api/v1/activities")
          .map(request => new URL(request.url()).search)).toEqual(expect.arrayContaining(["?type=all", "?type=events", "?type=rides"]));
        expect(await context.cookies()).toEqual([]);
        expect(errors.filter(error => !/Failed to load resource: the server responded with a status of 404/u.test(error))).toEqual([]);
      } finally { releaseSession(); await context.close(); }
    }, 45000);

    it("keeps an in-flight public query when the anonymous session resolves", async () => {
      const context = await browser.newContext(), page = await context.newPage();
      let releaseSession, releaseActivities;
      const sessionGate = new Promise(resolve => { releaseSession = resolve; });
      const activityGate = new Promise(resolve => { releaseActivities = resolve; });
      const started = [], failed = [];
      page.on("request", request => {
        if (new URL(request.url()).pathname === "/api/v1/activities") started.push(request);
      });
      page.on("requestfailed", request => {
        if (new URL(request.url()).pathname === "/api/v1/activities") failed.push(request);
      });
      await page.route("**/api/v1/auth/session", async route => {
        const response = await route.fetch(); await sessionGate; await route.fulfill({ response }).catch(() => {});
      });
      await page.route("**/api/v1/activities?*", async route => {
        const response = await route.fetch(); await activityGate; await route.fulfill({ response }).catch(() => {});
      });
      try {
        const requested = page.waitForRequest(request => new URL(request.url()).pathname === "/api/v1/activities");
        await page.goto(`${frontend.origin}/agenda`); await requested;
        await page.getByText("Cargando agenda…").waitFor();
        // Let StrictMode settle before selecting the currently active request.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const active = started.at(-1), previousCount = started.length;
        expect(active).toBeDefined(); expect(failed).not.toContain(active);
        releaseSession(); await page.getByRole("link", { name: "Iniciar sesión", exact: true }).waitFor();
        expect(failed).not.toContain(active); expect(started).toHaveLength(previousCount);
        releaseActivities(); await page.getByRole("list", { name: "Actividades" }).waitFor();
        expect(failed).not.toContain(active);
      } finally { releaseSession(); releaseActivities(); await context.close(); }
    }, 30000);

    it("handles empty agenda, unavailable resources and a simulated HTTP failure with retry", async () => {
      const context = await browser.newContext(), page = await context.newPage();
      try {
        await db.owner.query("UPDATE public.events SET evt_publication_status='withdrawn' WHERE evt_id=ANY($1::bigint[])", [eventIds]);
        await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='withdrawn' WHERE ord_id=ANY($1::bigint[])", [rideIds]);
        await page.goto(`${frontend.origin}/agenda`);
        await page.getByText("No hay actividades disponibles para este filtro.").waitFor();
        for (const path of ["/agenda/eventos/12", "/agenda/salidas/12", "/agenda/eventos/9223372036854775807"]) {
          await page.goto(frontend.origin + path); await page.getByRole("heading", { name: "Actividad no disponible" }).waitFor();
        }
        await db.owner.query("UPDATE public.events SET evt_publication_status='published' WHERE evt_id=ANY($1::bigint[])", [eventIds.slice(0, 5)]);
        await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='published' WHERE ord_id=ANY($1::bigint[])", [rideIds.slice(0, 3)]);
        await page.route("**/api/v1/activities?*", route => route.fulfill({ status: 503, contentType: "application/problem+json",
          body: JSON.stringify({ detail: "private-marker" }) }));
        await page.goto(`${frontend.origin}/agenda`);
        await page.getByRole("alert").filter({ hasText: "No se ha podido cargar la agenda" }).waitFor();
        expect(await page.getByText("private-marker").count()).toBe(0);
        await page.unroute("**/api/v1/activities?*");
        await page.getByRole("button", { name: "Reintentar" }).click();
        await page.getByRole("list", { name: "Actividades" }).waitFor();
      } finally {
        await db.owner.query("UPDATE public.events SET evt_publication_status='published' WHERE evt_id=ANY($1::bigint[])", [eventIds.slice(0, 5)]);
        await db.owner.query("UPDATE public.organized_rides SET ord_publication_status='published' WHERE ord_id=ANY($1::bigint[])", [rideIds.slice(0, 3)]);
        await context.close();
      }
    }, 30000);
  });
