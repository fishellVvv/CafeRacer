import { expect, test } from "@playwright/test";
import { makeEstablishmentDetail } from "../fixtures/establishment.js";

const venue = makeEstablishmentDetail({ id: "1" });
const label = `Imágenes de ${venue.tradeName}`;
const photos = ["12", "13", "11", "14"].map((fileId, sortOrder) => ({
  fileId, sortOrder, isPrimary: fileId === "11",
}));
const dimensions = { 11: [400, 600], 12: [900, 600], 13: [450, 600], 14: [1200, 300] };

async function openDetail(page, images, sizes = dimensions) {
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { authenticated: false, user: null } }));
  await page.route("**/api/v1/establishments/1", route => route.fulfill({ json: venue }));
  await page.route("**/api/v1/establishments/1/images", route => route.fulfill({ json: { items: images } }));
  await page.route("**/api/v1/images/*/content?*", route => {
    const fileId = new URL(route.request().url()).pathname.split("/").at(-2);
    const [width, height] = sizes[fileId];
    return route.fulfill({ contentType: "image/svg+xml", body:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="steelblue"/></svg>` });
  });
  await page.goto("http://127.0.0.1:4178/establecimientos/1");
  const carousel = page.getByRole("region", { name: label });
  await carousel.getByRole("list").evaluate(track => Promise.all([...track.querySelectorAll("img")].map(image => image.decode())));
  return carousel;
}

async function expectFittedPhotos(carousel, count) {
  const photos = carousel.getByRole("img");
  await expect(photos).toHaveCount(count);
  await expect.poll(() => carousel.getByRole("list").evaluate(track => {
    const viewport = track.parentElement.getBoundingClientRect();
    const column = track.closest("section").parentElement.getBoundingClientRect();
    const images = [...track.querySelectorAll('li:not([aria-hidden="true"]) img')];
    const width = images.reduce((total, image) => total + image.getBoundingClientRect().width, 0);
    const gaps = (images.length - 1) * parseFloat(getComputedStyle(track).columnGap);
    const alignment = images.length === 2 ? column.right - viewport.right : (column.left + column.right - viewport.left - viewport.right) / 2;
    return Math.abs(alignment) < 0.1 && Math.abs(viewport.width - width - gaps) < 0.1 &&
      viewport.width <= column.width + 0.1 && viewport.height === 200 && images.every(image => {
      const box = image.getBoundingClientRect();
      const ratio = image.naturalWidth / image.naturalHeight;
      return box.width > 0 && box.width <= box.height * ratio + 0.1 && box.height === 200 &&
        box.left >= viewport.left - 0.1 && box.right <= viewport.right + 0.1;
    });
  })).toBe(true);
}

for (const [name, originalWidths, expectedWidths, total] of [
  ["A", [600], [300], 300],
  ["B", [500, 500], [250, 250], 520],
  ["C", [600, 600], [290, 290], 600],
  ["D", [800, 400], [390, 190], 600],
]) {
  test(`caso ${name}: cajas de 200 px, columna de 600 px y separación de 20 px`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const gallery = originalWidths.map((_, index) => ({ fileId: String(index + 1), sortOrder: index, isPrimary: index === 0 }));
    const sizes = Object.fromEntries(gallery.map((image, index) => [image.fileId, [originalWidths[index], 400]]));
    const carousel = await openDetail(page, gallery, sizes);
    await page.addStyleTag({ content: 'div:has(> [aria-roledescription="carrusel"]) { inline-size: 600px; --space-24: 20px; }' });
    await expectFittedPhotos(carousel, expectedWidths.length);
    const images = carousel.getByRole("img");
    await expect.poll(() => images.evaluateAll(items => items.map(image => image.getBoundingClientRect().width))).toEqual(expectedWidths);
    expect((await carousel.boundingBox()).width).toBe(total);
    await expect(images.first()).toHaveCSS("object-fit", "cover");
    await expect(images.first()).toHaveCSS("object-position", "50% 50%");
    await expect(carousel.getByRole("list")).toHaveCSS("column-gap", "20px");
    await expect(carousel.getByRole("button")).toHaveCount(0);
  });
}

test("una panorámica con una foto muy estrecha reparte el espacio sin cajas de ancho cero", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const carousel = await openDetail(page, [photos[0], photos[2]], { 11: [100, 400], 12: [1800, 400] });
  await expectFittedPhotos(carousel, 2);
  const [narrow, wide] = await carousel.getByRole("img").evaluateAll(images => images.map(image => image.getBoundingClientRect().width));
  expect(narrow / wide).toBeCloseTo(100 / 1800, 3);
});

test("desplaza la misma pista de forma continua y recalcula los límites al cambiar la anchura", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const carousel = await openDetail(page, photos);
  const track = carousel.getByRole("list");
  const next = carousel.getByRole("button", { name: "Ver fotografía siguiente" });
  const previous = carousel.getByRole("button", { name: "Ver fotografía anterior" });
  const status = carousel.getByRole("status");
  await expect(status).toHaveText("Fotografías 1 a 2 de 4");
  await expect(previous).toHaveCount(0);
  await expectFittedPhotos(carousel, 2);
  const initial = await carousel.boundingBox();
  await track.evaluate(element => {
    const left = element.parentElement.getBoundingClientRect().left;
    window.carouselSlideNodes = [...element.children];
    window.carouselSlidePositions = [...element.children].map(slide => slide.getBoundingClientRect().x - left);
    window.carouselStep = element.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(element).columnGap);
  });
  await next.click();
  await expect(status).toHaveText("Fotografías 2 a 3 de 4");
  const sample = await track.evaluate(element => {
    const animation = element.getAnimations().find(animation => animation.transitionProperty === "transform");
    const duration = animation.effect.getTiming().duration;
    const region = element.closest("section");
    const resizing = region.getAnimations().find(animation => ["inline-size", "width"].includes(animation.transitionProperty));
    animation.pause();
    resizing.pause();
    animation.currentTime = duration / 2;
    resizing.currentTime = duration / 2;
    const slides = [...element.children];
    const middleWidth = region.getBoundingClientRect().width;
    const position = slide => slide.getBoundingClientRect().x - element.parentElement.getBoundingClientRect().left;
    const movements = slides.map((slide, i) => position(slide) - window.carouselSlidePositions[i]);
    const stableNodes = slides.every((slide, i) => slide === window.carouselSlideNodes[i]);
    animation.finish();
    resizing.finish();
    const total = position(slides[0]) - window.carouselSlidePositions[0];
    return { movements, total, stableNodes, duration, middleWidth, finalWidth: region.getBoundingClientRect().width, step: window.carouselStep };
  });
  expect(sample.stableNodes).toBe(true);
  expect(sample.duration).toBe(400);
  expect(sample.total).toBeLessThan(sample.movements[0]);
  expect(sample.movements[0]).toBeLessThan(0);
  for (const movement of sample.movements) expect(movement).toBeCloseTo(sample.movements[0]);
  expect(sample.total).toBeCloseTo(-sample.step, 1);
  expect(sample.middleWidth).toBeGreaterThan(initial.width);
  expect(sample.middleWidth).toBeLessThan(sample.finalWidth);

  await next.press("ArrowRight");
  await expect(status).toHaveText("Fotografías 3 a 4 de 4");
  await expect(next).toHaveCount(0);
  await expect(carousel).toBeFocused();
  await expectFittedPhotos(carousel, 2);
  expect((await carousel.boundingBox()).height).toBe(initial.height);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(status).toHaveText("Fotografía 3 de 4");
  await expect(next).toBeVisible();
  await next.click();
  await expect(status).toHaveText("Fotografía 4 de 4");
  await expectFittedPhotos(carousel, 1);
  expect((await carousel.boundingBox()).width).toBe(await carousel.evaluate(element => element.parentElement.getBoundingClientRect().width));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(status).toHaveText("Fotografías 3 a 4 de 4");
  await previous.click();
  await expect(status).toHaveText("Fotografías 2 a 3 de 4");
  await expectFittedPhotos(carousel, 2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(track).toHaveCSS("transition-duration", "0s");
});
