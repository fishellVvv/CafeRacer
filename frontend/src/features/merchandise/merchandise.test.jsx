import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../app/App/App.jsx";

const first = { id: "9007199254740993", name: "Camiseta", category: "clothing", priceEur: "29.90",
  primaryImageFileId: "9007199254740995" };
const second = { id: "2", name: "Taza", category: "other", priceEur: "9999999999.99", primaryImageFileId: "7" };
const detail = { ...first, description: "Algodón", sizesDescription: "S y M", coloursDescription: null,
  featuresDescription: "Diseño motero", images: [
    { fileId: "8", isPrimary: false, sortOrder: 1 },
    { fileId: first.primaryImageFileId, isPrimary: true, sortOrder: 5 },
  ] };
let client;
function page(path = "/merchandising", session = true) {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); this.querySelector("button")?.focus(); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (session) client.setQueryData(["auth", "session"], { authenticated: false, user: null });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></QueryClientProvider>);
}
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });

describe("IF-09/IF-10 public merchandising", () => {
  it("preserves API order, decimal strings and BIGINT links with contextual primary images", async () => {
    const fetch = vi.fn(async () => Response.json({ items: [first, second] }));
    vi.stubGlobal("fetch", fetch); page();
    const list = await screen.findByRole("list", { name: "Productos" });
    expect(within(list).getAllByRole("heading").map(item => item.textContent)).toEqual(["Camiseta", "Taza"]);
    expect(within(list).getByText("29,90 €")).toBeVisible();
    expect(within(list).getByText("9999999999,99 €")).toBeVisible();
    expect(within(list).getByRole("img", { name: "Imagen principal de Camiseta" })).toHaveAttribute("src",
      `/api/v1/images/${first.primaryImageFileId}/content?resourceType=merchandise&resourceId=${first.id}&variant=thumbnail`);
    expect(within(list).getByRole("img", { name: "Imagen principal de Taza" })).toHaveAttribute("src",
      "/api/v1/images/7/content?resourceType=merchandise&resourceId=2&variant=thumbnail");
    expect(within(list).getByRole("link", { name: "Ver producto: Camiseta" })).toHaveAttribute("href", `/merchandising/${first.id}`);
    expect(within(list).queryByText("Fotografía no disponible")).not.toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/merchandise"]);
  });

  it("applies combined filters through the API without filtering its returned order locally", async () => {
    const fetch = vi.fn(async url => Response.json({ items: url.includes("?") ? [second, first] : [first] }));
    vi.stubGlobal("fetch", fetch); page();
    await screen.findByRole("link", { name: "Ver producto: Camiseta" });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Buscar por nombre"), "  camiseta  ");
    await user.click(screen.getByRole("button", { name: "Ropa", exact: true }));
    expect(await screen.findByRole("link", { name: "Ver producto: Taza" })).toBeVisible();
    expect(within(screen.getByRole("list", { name: "Productos" })).getAllByRole("heading").map(h => h.textContent)).toEqual(["Taza", "Camiseta"]);
    await waitFor(() => expect(fetch.mock.calls.at(-1)[0]).toBe("/api/v1/merchandise?search=camiseta&category=clothing"));
    await user.clear(screen.getByLabelText("Buscar por nombre"));
    await waitFor(() => expect(screen.getByRole("status")).toBeEmptyDOMElement());
    expect(fetch.mock.calls.some(([url]) => url === "/api/v1/merchandise?category=clothing")).toBe(true);
    expect(screen.getByLabelText("Buscar por nombre")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Ropa", exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Buscar", exact: true })).not.toBeInTheDocument();
  });

  it("keeps previous products visible while the first category request is pending", async () => {
    let resolve;
    vi.stubGlobal("fetch", vi.fn(url => url.includes("category=") ? new Promise(done => { resolve = done; }) : Promise.resolve(Response.json({ items: [first] }))));
    page(); const user = userEvent.setup();
    await screen.findByRole("link", { name: "Ver producto: Camiseta" });
    await user.click(screen.getByRole("button", { name: "Otros", exact: true }));
    expect(screen.getByRole("link", { name: "Ver producto: Camiseta" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Actualizando productos");
    resolve(Response.json({ items: [] }));
    expect(await screen.findByText("No hay productos que coincidan con los filtros.")).toBeVisible();
  });

  it("offers all four category values", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [] }))); page();
    await screen.findByText("Todavía no hay productos publicados.");
    expect(within(screen.getByRole("group", { name: "Categoría" })).getAllByRole("button").map(button => button.textContent))
      .toEqual(["Todos", "Ropa", "Accesorios", "Complementos", "Otros"]);
  });

  it("navigates to a detail with descriptive options and returns to the list", async () => {
    const fetch = vi.fn(async url => Response.json(url === "/api/v1/merchandise" ? { items: [first] } : detail));
    vi.stubGlobal("fetch", fetch); page();
    await userEvent.setup().click(await screen.findByRole("link", { name: "Ver producto: Camiseta" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Camiseta" })).toBeVisible();
    expect(screen.getByText("IVA incluido").parentElement).toHaveTextContent("29,90 € IVA incluido");
    expect(screen.getByText("Algodón")).toBeVisible(); expect(screen.getByText("S y M")).toBeVisible();
    expect(screen.getByText("Diseño motero")).toBeVisible();
    expect(screen.queryByText("Colores")).not.toBeInTheDocument();
    const modal = screen.getByRole("dialog", { name: "Camiseta" });
    const gallery = within(screen.getByRole("list", { name: "Imágenes del producto" }));
    expect(within(modal).getByRole("img", { name: "Fotografía de Camiseta" })).toHaveAttribute("src", `/api/v1/images/${first.primaryImageFileId}/content?resourceType=merchandise&resourceId=${first.id}`);
    expect(gallery.getByRole("button", { name: "Imagen principal de Camiseta" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.setup().click(gallery.getByRole("button", { name: "Imagen 2 de Camiseta" }));
    expect(within(modal).getByRole("img", { name: "Fotografía de Camiseta" })).toHaveAttribute("src", `/api/v1/images/8/content?resourceType=merchandise&resourceId=${first.id}`);
    expect(screen.getByText("Consulta disponibilidad en tu establecimiento CafeRacer")).toBeVisible();
    expect(within(modal).queryByRole("link", { name: "Ver establecimientos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /comprar|reservar/i })).not.toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/v1/merchandise", `/api/v1/merchandise/${first.id}`]);
    await userEvent.setup().click(within(modal).getByRole("button", { name: "Cerrar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Merchandising CafeRacer" })).toBeVisible();
  });

  it("replaces only a failed catalogue image while preserving the product link and other images", async () => {
    const fetch = vi.fn(async () => Response.json({ items: [first, second] }));
    vi.stubGlobal("fetch", fetch); page();
    const image = await screen.findByRole("img", { name: "Imagen principal de Camiseta" });
    fireEvent.error(image);
    expect(image).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Imagen principal de Camiseta. Fotografía no disponible" })).toHaveTextContent("Fotografía no disponible");
    expect(screen.getByRole("img", { name: "Imagen principal de Taza" }).tagName).toBe("IMG");
    expect(screen.getByRole("link", { name: "Ver producto: Camiseta" })).toHaveAttribute("href", `/merchandising/${first.id}`);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("replaces a failed main image and allows selecting another photograph", async () => {
    const fetch = vi.fn(async () => Response.json(detail));
    vi.stubGlobal("fetch", fetch); page(`/merchandising/${first.id}`);
    const gallery = within(await screen.findByRole("list", { name: "Imágenes del producto" }));
    const modal = screen.getByRole("dialog", { name: "Camiseta" });
    const primary = within(modal).getByRole("img", { name: "Fotografía de Camiseta" });
    fireEvent.error(primary);
    expect(primary).not.toBeInTheDocument();
    expect(within(modal).getByRole("img", { name: "Fotografía de Camiseta. Fotografía no disponible" })).toBeVisible();
    await userEvent.setup().click(gallery.getByRole("button", { name: "Imagen 2 de Camiseta" }));
    expect(within(modal).getByRole("img", { name: "Fotografía de Camiseta" })).toBeVisible();
    expect(within(modal).getByRole("button", { name: "Cerrar" })).toBeVisible();
    expect(fetch.mock.calls.some(([url]) => url === `/api/v1/merchandise/${first.id}`)).toBe(true);
  });

  it("opens a direct product with one image and closes safely to the catalogue", async () => {
    const product = { ...detail, images: [detail.images[1]] };
    vi.stubGlobal("fetch", vi.fn(async url => Response.json(url === "/api/v1/merchandise" ? { items: [first] } : product)));
    page(`/merchandising/${first.id}`);
    const modal = await screen.findByRole("dialog", { name: "Camiseta" });
    expect(await within(modal).findByRole("heading", { name: "Camiseta" })).toBeVisible();
    expect(within(modal).queryByRole("list", { name: "Imágenes del producto" })).not.toBeInTheDocument();
    await userEvent.setup().click(within(modal).getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog", { name: "Camiseta" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Merchandising CafeRacer" })).toBeVisible();
  });

  it("loads a changed primary image after a previous failure when applying filters", async () => {
    const fetch = vi.fn(async url => Response.json({ items: [{ ...first, primaryImageFileId: url.includes("?") ? "9" : first.primaryImageFileId }] }));
    vi.stubGlobal("fetch", fetch); page();
    fireEvent.error(await screen.findByRole("img", { name: "Imagen principal de Camiseta" }));
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ropa", exact: true }));
    expect(await screen.findByAltText("Imagen principal de Camiseta")).toHaveAttribute("src",
      `/api/v1/images/9/content?resourceType=merchandise&resourceId=${first.id}&variant=thumbnail`);
    expect(screen.queryByText("Fotografía no disponible")).not.toBeInTheDocument();
  });

  it("omits absent optional characteristics without inventing variants", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...detail, sizesDescription: null, featuresDescription: null })));
    page(`/merchandising/${first.id}`);
    expect(await screen.findByRole("heading", { name: "Camiseta" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Características" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("distinguishes loading, empty catalogue and no filter matches", async () => {
    let resolve;
    const fetch = vi.fn().mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockResolvedValue(Response.json({ items: [] }));
    vi.stubGlobal("fetch", fetch); page();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando productos");
    expect(screen.getByRole("main").querySelector('[aria-busy="true"]')).toBeInTheDocument();
    resolve(Response.json({ items: [] }));
    expect(await screen.findByText("Todavía no hay productos publicados.")).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Otros", exact: true }));
    expect(await screen.findByText("No hay productos que coincidan con los filtros.")).toBeVisible();
  });

  it("offers retry after a safe HTTP error and shows an unavailable detail for 404", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("private-marker", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ items: [first] }));
    vi.stubGlobal("fetch", fetch); const view = page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar el catálogo");
    expect(document.body).not.toHaveTextContent("private-marker");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("link", { name: "Ver producto: Camiseta" })).toBeVisible();
    view.unmount(); client.clear();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ detail: "private-marker" }, { status: 404 })));
    page("/merchandising/9");
    expect(await screen.findByRole("heading", { name: "Producto no disponible" })).toBeVisible();
    expect(within(screen.getByRole("dialog", { name: "Producto" })).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("private-marker");
  });

  it.each([
    { ...first, priceEur: 29.9 }, { ...first, priceEur: "29.9" }, { ...first, priceEur: "0.00" },
    { ...first, id: 2 }, { ...first, category: "private" }, { ...first, primaryImageFileId: null },
  ])("rejects an invalid summary", async item => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [item] }))); page();
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it.each([
    { ...detail, images: [...detail.images].reverse() },
    { ...detail, images: detail.images.map(image => ({ ...image, isPrimary: false })) },
    { ...detail, primaryImageFileId: "999" },
    { ...detail, description: null },
  ])("rejects invalid details and inconsistent galleries", async body => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(body))); page(`/merchandising/${first.id}`);
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("does not render private extra fields and remains public if session lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async url => {
      if (url === "/api/v1/auth/session") throw new TypeError("offline");
      return Response.json({ ...detail, storageLocator: "private-marker",
        images: detail.images.map(image => ({ ...image, secret: "private-marker" })) });
    }));
    page(`/merchandising/${first.id}`, false);
    expect(await screen.findByRole("heading", { name: "Camiseta", level: 1 })).toBeVisible();
    expect(document.body).not.toHaveTextContent("private-marker");
  });
});
