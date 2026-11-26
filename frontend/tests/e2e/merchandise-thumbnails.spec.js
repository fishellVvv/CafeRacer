import { expect, test } from "@playwright/test";

async function openProduct(page, count, name = "Camiseta") {
  const item = { id: "7", name, category: "clothing", priceEur: "29.90", primaryImageFileId: "8" };
  const product = { ...item, description: "Descripción", sizesDescription: null, coloursDescription: null, featuresDescription: null,
    images: Array.from({ length: count }, (_, index) => ({ fileId: String(index + 8), isPrimary: index === 0, sortOrder: index })) };
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/api/v1/merchandise", route => route.fulfill({ json: { items: [item] } }));
  await page.route("**/api/v1/merchandise/7", route => route.fulfill({ json: product }));
  await page.route("**/api/v1/images/**", route => {
    const id = Number(new URL(route.request().url()).pathname.split("/")[4]);
    const width = id % 3 === 2 ? 600 : id % 2 ? 400 : 800;
    return route.fulfill({ contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="600"><rect width="100%" height="100%" fill="steelblue"/></svg>` });
  });
  await page.goto("http://127.0.0.1:4178/merchandising/7");
  const modal = page.getByRole("dialog", { name });
  await expect(modal).toBeVisible();
  if (count > 1) await modal.getByRole("list", { name: "Imágenes del producto" }).evaluate(list => Promise.all([...list.querySelectorAll("img")].map(image => image.decode())));
  return modal;
}

test("muestra imágenes completas proporcionales y controles solo si hay desbordamiento", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  const modal = await openProduct(page, 3);
  const carousel = modal.getByRole("region", { name: "Imágenes de Camiseta" });
  await expect(carousel.getByRole("button", { name: /Ver fotografía/ })).toHaveCount(0);
  await expect(modal.getByRole("img", { name: "Fotografía de Camiseta" })).toHaveCSS("object-fit", "contain");
  const photo = modal.getByRole("img", { name: "Fotografía de Camiseta" });
  await expect.poll(() => photo.evaluate(image => {
    const box = image.parentElement.getBoundingClientRect(), rect = image.getBoundingClientRect();
    return Math.abs(box.width - box.height) < 1 && Math.abs(rect.width - box.width) < 1 && Math.abs(rect.height - box.height) < 1 && Math.abs(rect.width / rect.height - image.naturalWidth / image.naturalHeight) < 0.01 && rect.width <= image.naturalWidth && rect.height <= image.naturalHeight;
  })).toBe(true);
  await carousel.getByRole("button", { name: "Imagen 3 de Camiseta" }).click();
  await expect.poll(() => photo.evaluate(image => {
    const rect = image.getBoundingClientRect(), box = image.parentElement.getBoundingClientRect();
    return Math.abs(rect.width - box.width) < 1 && rect.height <= box.height && Math.abs(rect.width / rect.height - image.naturalWidth / image.naturalHeight) < 0.01 && rect.width <= image.naturalWidth && rect.height <= image.naturalHeight;
  })).toBe(true);
  await expect(carousel.getByRole("button", { name: "Imagen principal de Camiseta" })).toHaveCSS("border-top-width", "0px");
  expect((await modal.boundingBox()).y).toBeGreaterThanOrEqual(32);
  const bounds = await carousel.boundingBox();
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(800);
  await carousel.getByRole("button", { name: "Imagen 2 de Camiseta" }).click();
  await expect(modal.getByRole("img", { name: "Fotografía de Camiseta" })).toHaveAttribute("src", /\/images\/9\/content/u);
  await expect.poll(() => photo.evaluate(image => {
    const rect = image.getBoundingClientRect(), box = image.parentElement.getBoundingClientRect();
    return Math.abs(rect.height - box.height) < 1 && rect.width <= box.width && Math.abs(rect.width / rect.height - image.naturalWidth / image.naturalHeight) < 0.01 && rect.width <= image.naturalWidth && rect.height <= image.naturalHeight;
  })).toBe(true);
});

test("mantiene el cierre accesible a la derecha con nombres largos", async ({ page }) => {
  const name = "Producto de nombre extraordinariamente largo para comprobar su distribución";
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const modal = await openProduct(page, 1, name);
    const button = modal.getByRole("button", { name: "Cerrar" }), title = modal.getByRole("heading", { name });
    const buttonBox = await button.boundingBox(), titleBox = await title.boundingBox(), modalBox = await modal.boundingBox();
    expect(buttonBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width);
    expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(modalBox.x + modalBox.width);
    expect(buttonBox.y).toBeLessThan(titleBox.y + titleBox.height);
    expect(buttonBox.width).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await button.click();
    await expect(modal).toHaveCount(0);
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("desplaza las miniaturas y permite regresar sin desbordamiento en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const modal = await openProduct(page, 8);
  const carousel = modal.getByRole("region", { name: "Imágenes de Camiseta" });
  const next = carousel.getByRole("button", { name: "Ver fotografía siguiente" });
  await expect(next).toBeVisible(); await next.click();
  await expect(carousel.getByRole("button", { name: "Ver fotografía anterior" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
