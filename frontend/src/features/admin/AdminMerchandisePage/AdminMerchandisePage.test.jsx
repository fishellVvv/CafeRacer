import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, createRoutesFromElements, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeElements } from "../../../app/App/routeElements.jsx";
const actor = { id: "8", name: "Admin", administrativeRole: "general_administrator", managedEstablishmentId: null };
const base = "/api/v1/admin/merchandise", token = "a".repeat(43);
const draft = { id: "9007199254740993", name: "Camiseta", description: null, category: null, priceEur: null, sizesDescription: null, coloursDescription: null, featuresDescription: null, publicationStatus: "draft", primaryImageFileId: null, images: [] };
const published = { ...draft, id: "9", name: "Taza", description: "Descripción", category: "other", priceEur: "9.90", publicationStatus: "published", primaryImageFileId: "10", images: [{ fileId: "10", isPrimary: true, sortOrder: 1 }] };
const problem = status => Response.json({ status }, { status, headers: { "Content-Type": "application/problem+json" } });
let client; afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });
function setup(handler, user = actor) {
  client = new QueryClient(); const fetch = vi.fn(async (path, options = {}) => {
    if (path === "/api/v1/auth/session") return Response.json({ authenticated: true, user });
    if (path === "/api/v1/auth/csrf") return Response.json({ csrfToken: token });
    const result = await handler?.(path, options); if (result) return result;
    if (path.startsWith(base + "?") || path === base) return Response.json({ items: [published, draft] });
    if (path === `${base}/${draft.id}`) return Response.json(draft);
    if (path === `${base}/${published.id}`) return Response.json(published);
    return problem(404);
  }); vi.stubGlobal("fetch", fetch);
  const router = createMemoryRouter(createRoutesFromElements(routeElements()), { initialEntries: ["/admin/merchandising"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>); return { fetch, router };
}
it("muestra listado y filtra mediante la API", async () => {
  const user = userEvent.setup(), { fetch } = setup(); expect(await screen.findByRole("button", { name: "Ver producto Taza" })).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Estado"), "withdrawn"); await waitFor(() => expect(fetch.mock.calls.some(([path]) => path === base + "?publicationStatus=withdrawn")).toBe(true));
});
it("deniega gestores sin cargar productos", async () => {
  const { fetch } = setup(null, { ...actor, administrativeRole: "establishment_manager", managedEstablishmentId: "7" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado"); expect(fetch.mock.calls.some(([path]) => path === base)).toBe(false);
});
it("crea borrador vacío con CSRF y muestra su detalle", async () => {
  const user = userEvent.setup(), { fetch } = setup((path, options) => path === base && options.method === "POST" ? Response.json(draft, { status: 201 }) : null);
  await user.click(await screen.findByRole("button", { name: "Crear borrador" })); await user.click(screen.getByRole("button", { name: "Guardar producto" }));
  expect(await screen.findByText("Producto guardado.")).toBeVisible(); const call = fetch.mock.calls.find(([path, options]) => path === base && options.method === "POST");
  expect(JSON.parse(call[1].body)).toEqual({}); expect(call[1].headers["X-CSRF-Token"]).toBe(token);
  expect(screen.getByRole("button", { name: "Publicar producto" })).toBeDisabled(); expect(screen.getByText(/gestión está pendiente de API-B11/u)).toBeVisible();
});
it("edita parcialmente y valida precio y obligatorios de un publicado", async () => {
  const user = userEvent.setup(); let body; setup((path, options) => { if (path === `${base}/9` && options.method === "PATCH") { body = JSON.parse(options.body); return Response.json({ ...published, ...body }); } });
  await user.click(await screen.findByRole("button", { name: "Ver producto Taza" })); await user.click(await screen.findByRole("button", { name: "Editar producto" }));
  fireEvent.change(screen.getByLabelText("Precio en euros"), { target: { value: "1.999" } }); await user.click(screen.getByRole("button", { name: "Guardar producto" }));
  expect(screen.getByText("Indica un precio positivo con dos decimales.")).toBeVisible(); expect(screen.getByLabelText("Precio en euros")).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(screen.getByLabelText("Precio en euros"), { target: { value: "9.90" } }); fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "" } });
  await user.click(screen.getByRole("button", { name: "Guardar producto" })); expect(screen.getByText("Este dato es obligatorio para un producto publicado.")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nueva" } }); await user.click(screen.getByRole("button", { name: "Guardar producto" }));
  await waitFor(() => expect(body).toEqual({ name: "Nueva" })); expect(await screen.findByText("Producto guardado.")).toBeVisible();
});
it("retira y republica previa confirmación", async () => {
  const user = userEvent.setup(); let state = { ...published }; const actions = [];
  setup((path, options) => { if (path === `${base}/9` && !options.method) return Response.json(state);
    if (path === `${base}/9/withdraw` || path === `${base}/9/publish`) { actions.push(path); state = { ...state, publicationStatus: path.endsWith("withdraw") ? "withdrawn" : "published" }; return Response.json(state); } });
  await user.click(await screen.findByRole("button", { name: "Ver producto Taza" })); await user.click(await screen.findByRole("button", { name: "Retirar producto" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar retirada" })); expect(await screen.findByText("Producto retirado.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Publicar producto" })); await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar publicación" }));
  expect(await screen.findByText("Producto publicado.")).toBeVisible(); expect(actions).toHaveLength(2);
});
it("protege el borrador y consulta una respuesta incierta sin repetir la escritura", async () => {
  const user = userEvent.setup(); let writes = 0; const { router } = setup((path, options) => { if (path === `${base}/${draft.id}` && options.method === "PATCH") { writes++; return problem(503); } });
  await user.click(await screen.findByRole("button", { name: "Ver producto Camiseta" })); await user.click(await screen.findByRole("button", { name: "Editar producto" }));
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nuevo" } });
  await user.click(within(screen.getByRole("navigation", { name: "Navegación de administración general" })).getByRole("link", { name: "Rutas" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Seguir editando" })); expect(router.state.location.pathname).toBe("/admin/merchandising");
  await user.click(screen.getByRole("button", { name: "Guardar producto" })); expect(await screen.findByRole("alert")).toHaveTextContent("No se conoce el resultado");
  await user.click(screen.getByRole("button", { name: "Consultar estado persistido" })); expect(await screen.findByText(/Estado persistido: Borrador/u)).toBeVisible();
  expect(screen.getByLabelText("Nombre")).toHaveValue("Nuevo"); await user.click(screen.getByRole("button", { name: "Conservar borrador" })); expect(writes).toBe(1);
});

it("evita envíos simultáneos y recupera una creación incierta sin limitar el listado", async () => {
  const user = userEvent.setup(); let finish, writes = 0; const { fetch } = setup((path, options) => {
    if (path === base && options.method === "POST") { writes++; return new Promise(resolve => { finish = () => resolve(problem(503)); }); }
  });
  await user.selectOptions(await screen.findByLabelText("Estado"), "published");
  await user.click(screen.getByRole("button", { name: "Crear borrador" }));
  const form = screen.getByRole("button", { name: "Guardar producto" }).closest("form");
  fireEvent.submit(form); fireEvent.submit(form); await waitFor(() => expect(writes).toBe(1)); finish();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se conoce el resultado");
  await user.click(screen.getByRole("button", { name: "Consultar estado persistido" }));
  expect(await screen.findByText(/Revisa el listado/u)).toBeVisible(); expect(screen.getByLabelText("Estado")).toHaveValue("");
  expect(fetch.mock.calls.filter(([path, options]) => path === base && options.method === "POST")).toHaveLength(1);
});
