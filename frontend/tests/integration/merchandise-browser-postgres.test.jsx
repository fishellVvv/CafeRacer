// @vitest-environment node
import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresSandbox } from "../../../backend/tests/support/postgres-sandbox.js";
import { startPublicFrontend } from "../support/public-frontend.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")(
  "I03.4 / IF-09–IF-10 with real Chrome, Express and PostgreSQL", () => {
    let db, frontend, browser;
    const previousSecret = process.env.SESSION_SECRET, marker = "private-i034-" + randomUUID();
    const ids = ["2", "10", "9007199254740993", "30", "31"];
    const files = ["9007199254740995", "9007199254740996"];

    beforeAll(async () => {
      db = await new PostgresSandbox().open();
      expect(db.identity.version).toMatch(/^18\.6(?:\D|$)/u);
      await db.load();
      const objects = new Map();
      for (const [index, id] of files.entries()) {
        const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: index ? "blue" : "red" } }).png().toBuffer();
        const locator = marker + id;
        objects.set(locator, bytes);
        await db.owner.query(`INSERT INTO public.files
          (fil_id,fil_file_kind,fil_storage_locator,fil_original_name,fil_mime_type,fil_size_bytes,fil_width,fil_height)
          OVERRIDING SYSTEM VALUE VALUES ($1,'image',$2,'private-photo.png','image/png',$3,2,2)`, [id, locator, bytes.length]);
      }
      for (const [id, status, name, category, price] of [
        ["2", "published", "Camiseta Café", "clothing", "29.90"],
        ["10", "published", "CAMISETA Moto", "accessories", "0.01"],
        [ids[2], "published", "Taza", "other", "9999999999.99"],
        ["30", "draft", "Camiseta borrador", "clothing", "5.00"],
        ["31", "withdrawn", "Camiseta retirada", "clothing", "5.00"],
      ]) {
        await db.owner.query(`INSERT INTO public.merchandise_products
          (mpr_id,mpr_publication_status,mpr_name,mpr_description,mpr_category,mpr_price_eur,
           mpr_sizes_description,mpr_features_description)
          OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,'Descripción de prueba',$4,$5,'S y M','Algodón')`,
        [id, status, name, category, price]);
        if (status === "published") await db.owner.query(`INSERT INTO public.merchandise_product_images
          (mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,true,5)`, [id, files[0]]);
      }
      await db.owner.query(`INSERT INTO public.merchandise_product_images
        (mpi_mpr_id,mpi_fil_id,mpi_is_primary,mpi_sort_order) VALUES ($1,$2,false,1)`, [ids[2], files[1]]);
      process.env.SESSION_SECRET = randomBytes(48).toString("base64url");
      frontend = await startPublicFrontend(db.config.app, { fileStorage: { read: async locator => {
        const bytes = objects.get(locator);
        return bytes ? new Blob([bytes]).stream() : null;
      } } });
      browser = await chromium.launch({ channel: "chrome", headless: true });
      process.stdout.write(`Isolated integration: ${db.identity.database}, ${db.identity.role}, PostgreSQL ${db.identity.version}, Chrome ${browser.version()}\n`);
    }, 20000);

    afterAll(async () => {
      try {
        await browser?.close(); await frontend?.close();
        if (db?.before) {
          await db.owner.query("DELETE FROM public.merchandise_product_images WHERE mpi_mpr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.merchandise_products WHERE mpr_id=ANY($1::bigint[])", [ids]);
          await db.owner.query("DELETE FROM public.files WHERE fil_id=ANY($1::bigint[])", [files]);
          await db.cleanup(); await db.clearRequestLimits(); await db.verifyRestored();
        }
      } finally {
        if (previousSecret === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = previousSecret;
        await db?.close();
      }
    });

    it.each([1440, 390])("checks public shopping catalogue journey and layout at %i px", async width => {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage(), errors = [], requests = [];
      const unavailable = ["30", "31", "9223372036854775807"];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => {
        if (message.type() !== "error") return;
        const expected = unavailable.some(id => message.location().url === `${frontend.origin}/api/v1/merchandise/${id}`)
          && /Failed to load resource: the server responded with a status of 404/u.test(message.text());
        if (!expected) errors.push(message.text());
      });
      page.on("request", request => requests.push(request));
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
        await page.getByRole("link", { name: "Iniciar sesión", exact: true, includeHidden: true }).waitFor({ state: "attached" });
        const homeLink = page.getByRole("link", { name: "Ver merchandising", exact: true });
        expect(await homeLink.getAttribute("href")).toBe("/merchandising");
        const navigation = page.getByRole("navigation", { name: "Navegación principal", includeHidden: true });
        expect(await navigation.getByRole("link", { name: "Merchandising", includeHidden: true }).getAttribute("href")).toBe("/merchandising");
        await page.keyboard.press("Tab");
        expect(await page.getByRole("link", { name: "Saltar al contenido" }).evaluate(link => link === document.activeElement)).toBe(true);
        await page.keyboard.press("Enter"); expect(await page.evaluate(() => document.activeElement.id)).toBe("contenido");
        await homeLink.focus(); expect(await homeLink.evaluate(link => getComputedStyle(link).outlineStyle)).not.toBe("none");
        await page.keyboard.press("Enter");
        const list = page.getByRole("list", { name: "Productos" }); await list.waitFor();
        expect(await list.locator("h3").allTextContents()).toEqual(["Camiseta Café", "CAMISETA Moto", "Taza"]);
        expect(await list.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href"))))
          .toEqual(ids.slice(0, 3).map(id => `/merchandising/${id}`));
        expect(await list.getByText("29,90 €").count()).toBe(1);
        expect(await list.getByText("0,01 €").count()).toBe(1);
        expect(await list.getByText("9999999999,99 €").count()).toBe(1);
        await expect.poll(() => list.locator("img").count()).toBe(3);
        await list.locator("img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
        expect(await page.getByText("Camiseta borrador").count()).toBe(0);
        expect(await page.getByText("Camiseta retirada").count()).toBe(0);
        await inspectLayout();
        const large = list.getByRole("link", { name: "Ver producto: Taza" });
        await large.focus(); await page.keyboard.press("Enter");
        await page.getByRole("heading", { name: "Taza", level: 1 }).waitFor();
        expect(new URL(page.url()).pathname).toBe(`/merchandising/${ids[2]}`);
        expect(await page.getByText("IVA incluido").locator("..").textContent()).toContain("9999999999,99 € IVA incluido");
        expect(await page.getByText("Descripción de prueba").count()).toBe(1);
        const detail = page.getByRole("dialog", { name: "Taza" });
        expect(await detail.getByText("S y M", { exact: true }).count()).toBe(1);
        expect(await detail.getByText("Algodón", { exact: true }).count()).toBe(1);
        await detail.getByRole("img", { name: "Fotografía de Taza" }).evaluate(image => image.decode());
        expect(await page.getByText("Consulta disponibilidad en tu establecimiento CafeRacer").count()).toBe(1);
        expect(await page.getByRole("dialog", { name: "Taza" }).getByRole("link", { name: "Ver establecimientos" }).count()).toBe(0);
        expect(await page.getByRole("button", { name: /comprar|reservar|pagar/i }).count()).toBe(0);
        await inspectLayout();
        await page.getByRole("dialog", { name: "Taza" }).getByRole("button", { name: "Cerrar" }).click(); await list.waitFor();
        const search = page.getByLabel("Buscar por nombre");
        async function chooseCategory(name) {
          const selector = page.getByRole("combobox", { name: "Categoría" });
          if (await selector.count()) { await selector.click(); await page.getByRole("option", { name, exact: true }).click(); }
          else await page.getByRole("button", { name, exact: true }).click();
        }
        await chooseCategory("Accesorios");
        await page.waitForFunction(() => [...document.querySelectorAll('ul[aria-label="Productos"] h3')].map(h => h.textContent).join("|") === "CAMISETA Moto");
        expect(await list.locator("h3").allTextContents()).toEqual(["CAMISETA Moto"]);
        await chooseCategory("Todos"); await list.waitFor();
        await search.fill("  mIsEt  ");
        await page.waitForFunction(() => [...document.querySelectorAll('ul[aria-label="Productos"] h3')].map(h => h.textContent).join("|") === "Camiseta Café|CAMISETA Moto");
        expect(await list.locator("h3").allTextContents()).toEqual(["Camiseta Café", "CAMISETA Moto"]);
        await chooseCategory("Ropa");
        await page.waitForFunction(() => [...document.querySelectorAll('ul[aria-label="Productos"] h3')].map(h => h.textContent).join("|") === "Camiseta Café");
        expect(await list.locator("h3").allTextContents()).toEqual(["Camiseta Café"]);
        await search.fill("sin-coincidencias");
        await page.getByText("No hay productos que coincidan con los filtros.").waitFor();
        await search.clear(); await chooseCategory("Todos"); await list.waitFor();
        const hidden = [];
        for (const id of unavailable) {
          const response = await context.request.get(`${frontend.origin}/api/v1/merchandise/${id}`);
          expect(response.status()).toBe(404); hidden.push(await response.json());
          await page.goto(`${frontend.origin}/merchandising/${id}`);
          const unavailableProduct = page.getByRole("dialog", { name: "Producto", exact: true });
          await unavailableProduct.getByRole("heading", { name: "Producto no disponible", exact: true, level: 1 }).waitFor();
          await unavailableProduct.getByRole("button", { name: "Cerrar", exact: true }).click();
          await unavailableProduct.waitFor({ state: "hidden" });
          await page.waitForURL(`${frontend.origin}/merchandising`);
        }
        expect(hidden[0]).toEqual(hidden[1]); expect(hidden[1]).toEqual(hidden[2]);
        const body = await (await context.request.get(`${frontend.origin}/api/v1/merchandise/${ids[2]}`)).json();
        expect(body.images).toEqual([{ fileId: files[1], isPrimary: false, sortOrder: 1 }, { fileId: files[0], isPrimary: true, sortOrder: 5 }]);
        expect(JSON.stringify(body)).not.toMatch(new RegExp(`${marker}|private-photo|storage|publication`));
        expect(requests.some(request => {
          const url = new URL(request.url());
          return url.pathname === "/api/v1/merchandise" && url.searchParams.get("search") === "mIsEt" &&
            url.searchParams.get("category") === "clothing";
        })).toBe(true);
        const photos = requests.filter(request => new URL(request.url()).pathname.startsWith("/api/v1/images/"));
        expect(photos.length).toBeGreaterThan(0);
        for (const request of photos) {
          const url = new URL(request.url());
          expect(url.origin).toBe(frontend.origin);
          expect(url.searchParams.get("resourceType")).toBe("merchandise");
          expect(ids.slice(0, 3)).toContain(url.searchParams.get("resourceId"));
          expect(url.pathname).toMatch(new RegExp(`^/api/v1/images/(?:${files.join("|")})/content$`, "u"));
        }
        expect(requests.every(request => !new URL(request.url()).pathname.startsWith("/api/v1/files"))).toBe(true);
        expect(await context.cookies()).toEqual([]);
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await navigation.getByRole("link", { name: "Establecimientos" }).click();
        await page.getByRole("list", { name: "Establecimientos" }).waitFor();
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await navigation.getByRole("link", { name: "Rutas" }).click();
        await page.getByText("Todavía no hay rutas publicadas.").waitFor();
        if (width === 390) await page.getByRole("button", { name: "Menú principal" }).click();
        await navigation.getByRole("link", { name: "Agenda" }).click();
        await page.getByText("No hay actividades disponibles para este filtro.").waitFor();
        expect(errors).toEqual([]);
      } finally { await context.close(); }
    }, 45000);

    it("keeps an in-flight public query during anonymous session resolution", async () => {
      const context = await browser.newContext(), page = await context.newPage(), started = [], failed = [];
      let releaseSession, releaseProducts;
      const sessionGate = new Promise(resolve => { releaseSession = resolve; });
      const productGate = new Promise(resolve => { releaseProducts = resolve; });
      page.on("request", request => { if (new URL(request.url()).pathname === "/api/v1/merchandise") started.push(request); });
      page.on("requestfailed", request => { if (new URL(request.url()).pathname === "/api/v1/merchandise") failed.push(request); });
      await page.route("**/api/v1/auth/session", async route => {
        const response = await route.fetch(); await sessionGate; await route.fulfill({ response }).catch(() => {});
      });
      await page.route("**/api/v1/merchandise", async route => {
        const response = await route.fetch(); await productGate; await route.fulfill({ response }).catch(() => {});
      });
      try {
        const requested = page.waitForRequest(request => new URL(request.url()).pathname === "/api/v1/merchandise");
        await page.goto(`${frontend.origin}/merchandising`); await requested;
        await page.getByText("Cargando productos…").waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const active = started.at(-1), count = started.length;
        expect(active).toBeDefined(); expect(failed).not.toContain(active);
        releaseSession(); await page.getByRole("link", { name: "Iniciar sesión", exact: true }).waitFor();
        expect(failed).not.toContain(active); expect(started).toHaveLength(count);
        releaseProducts(); await page.getByRole("list", { name: "Productos" }).waitFor();
        expect(failed).not.toContain(active);
      } finally { releaseSession(); releaseProducts(); await context.close(); }
    }, 30000);

    it("handles an empty persisted catalogue and recovers from a simulated 503", async () => {
      const context = await browser.newContext(), page = await context.newPage();
      try {
        await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='withdrawn' WHERE mpr_id=ANY($1::bigint[])", [ids.slice(0, 3)]);
        await page.goto(`${frontend.origin}/merchandising`);
        await page.getByText("Todavía no hay productos publicados.").waitFor();
        await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='published' WHERE mpr_id=ANY($1::bigint[])", [ids.slice(0, 3)]);
        await page.route("**/api/v1/merchandise", route => route.fulfill({ status: 503, contentType: "application/problem+json",
          body: JSON.stringify({ detail: "private-marker" }) }));
        await page.reload();
        await page.getByRole("alert").filter({ hasText: "No se ha podido cargar el catálogo" }).waitFor();
        expect(await page.getByText("private-marker").count()).toBe(0);
        await page.unroute("**/api/v1/merchandise");
        await page.getByRole("button", { name: "Reintentar" }).click();
        await page.getByRole("list", { name: "Productos" }).waitFor();
      } finally {
        await db.owner.query("UPDATE public.merchandise_products SET mpr_publication_status='published' WHERE mpr_id=ANY($1::bigint[])", [ids.slice(0, 3)]);
        await context.close();
      }
    }, 30000);
  });
