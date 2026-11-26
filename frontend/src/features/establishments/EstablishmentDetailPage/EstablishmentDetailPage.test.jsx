import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, Link } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { makeEstablishmentDetail } from "../../../../tests/fixtures/establishment.js";

const detail = makeEstablishmentDetail();
const detailUrl = `/establecimientos/${detail.id}`;
const parkingRoute = `/aparcamiento?establecimiento=${detail.id}`;
let client;

beforeEach(() => {
  window.history.replaceState(null, "", detailUrl);
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  // This feature suite uses a known anonymous header; shared-session HTTP is tested separately.
  client.setQueryData(["auth", "session"], { authenticated: false, user: null });
});
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });

function renderPage({ navigation = false } = {}) {
  return render(<QueryClientProvider client={client}><BrowserRouter>
    {navigation && <Link to="/establecimientos/2">Otra ficha de prueba</Link>}<App />
  </BrowserRouter></QueryClientProvider>);
}
function respond(value = detail) {
  const mock = vi.fn().mockImplementation(async url => Response.json(url.endsWith("/images") ? { items: [] } : value)); vi.stubGlobal("fetch", mock); return mock;
}
function problem(status) {
  return Response.json({ type: "about:blank", title: "private-marker", status, detail: "SELECT private-marker" },
    { status, headers: { "Content-Type": "application/problem+json" } });
}

describe("IF-03 with controlled HTTP responses", () => {
  it("shows a named loading state without invented information", async () => {
    const pending = Promise.withResolvers();
    vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(Response.json({ items: [] })));
    renderPage();
    expect(await screen.findByText("Cargando establecimiento…")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Ficha del establecimiento" })).toBeVisible();
    expect(screen.queryByText("Disponible")).not.toBeInTheDocument();
    pending.resolve(Response.json(detail));
    expect(await screen.findByRole("heading", { level: 1, name: detail.tradeName })).toBeVisible();
  });

  it("presents public information and only available services in order, including unnamed ones", async () => {
    const unavailable = { ...detail.services[1], name: "Servicio excluido" };
    const unnamedAvailable = { ...detail.services[1], id: "3", available: true };
    respond({ ...detail, services: [detail.services[0], unavailable, unnamedAvailable] }); renderPage();
    const hero = within(await screen.findByRole("region", { name: detail.tradeName }));
    expect(hero.getByRole("heading", { level: 1, name: detail.tradeName })).toBeVisible();
    expect(hero.getByText(detail.description)).toBeVisible();
    expect(hero.getByRole("link", { name: "Volver a establecimientos" })).toHaveAttribute("href", "/establecimientos");
    expect(hero.getAllByRole("link")).toHaveLength(1);
    expect(hero.queryByText(detail.address)).not.toBeInTheDocument();
    const about = within(screen.getByRole("region", { name: "Más que un café" }));
    expect(about.getByText(`En ${detail.tradeName} podrás disfrutar de la cultura de la moto en todas sus formas, con servicios como Cafetería.`)).toBeVisible();
    expect(about.queryByText(detail.description)).not.toBeInTheDocument();
    const visit = within(screen.getByRole("region", { name: "Planea tu visita" }));
    expect(visit.getByText(detail.address, { selector: "address" })).toBeVisible();
    expect(visit.getByText(detail.openingHours)).toBeVisible();
    expect(visit.getByText("Teléfono:", { selector: "dt" })).toBeVisible();
    expect(visit.getByText("Mail:", { selector: "dt" })).toBeVisible();
    expect(visit.getByRole("link", { name: detail.contactPhone })).toHaveAttribute("href", `tel:${detail.contactPhone}`);
    expect(visit.getByRole("link", { name: detail.contactEmail })).toHaveAttribute("href", `mailto:${detail.contactEmail}`);
    expect(within(visit.getByRole("complementary", { name: "Avisos del local" })).getByText(detail.operationalNotices)).toBeVisible();
    const map = visit.getByRole("link", { name: /^Ver en mapa/i });
    const mapUrl = new URL(map.href);
    expect(mapUrl.origin + mapUrl.pathname).toBe("https://www.google.com/maps/search/");
    expect(mapUrl.searchParams.get("api")).toBe("1");
    expect(mapUrl.searchParams.get("query")).toBe(`${detail.latitude},${detail.longitude}`);
    expect(map).toHaveAttribute("target", "_blank");
    expect(map).toHaveAttribute("rel", "noopener noreferrer");
    const services = within(screen.getByRole("region", { name: "Qué encontrarás" }));
    expect(services.getByText("Servicios del local")).toBeVisible();
    const list = within(services.getByRole("list", { name: "Servicios del establecimiento" }));
    const [named, unnamed] = list.getAllByRole("listitem");
    expect([...named.children].map(element => element.textContent))
      .toEqual(["Cafetería", "Barra de prueba", "Servicio de prueba"]);
    expect([...unnamed.children].map(element => element.textContent)).toEqual(["Cafetería"]);
    expect(services.queryByText(unavailable.name)).not.toBeInTheDocument();
    expect(services.queryByText(/^(No )?disponible$/iu)).not.toBeInTheDocument();
    expect(list.getAllByRole("heading").map(h => h.textContent)).toEqual(["Barra de prueba", "Cafetería"]);
    expect(visit.queryByRole("link", { name: /aparcamiento/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    { label: "Ver agenda", heading: "Próximas actividades", level: 2, pathname: "/agenda", returnTo: null },
    { label: "Consultar aparcamiento", heading: "Iniciar sesión", level: 1, pathname: "/iniciar-sesion", returnTo: parkingRoute },
  ])("opens the existing destination for $label from Sigue la ruta", async ({ label, heading, level, pathname, returnTo }) => {
    vi.stubGlobal("fetch", vi.fn(async url => {
      if (url === "/api/v1/auth/session") return Response.json({ authenticated: false, user: null });
      return Response.json(url === `/api/v1/establishments/${detail.id}` ? detail : { items: [] });
    }));
    renderPage();
    const section = await screen.findByRole("region", { name: "Sigue la ruta" });
    expect(screen.getByRole("region", { name: "Planea tu visita" }).nextElementSibling).toBe(section);
    expect(within(section).getByText("Descubre más")).toBeVisible();
    const [agendaCard, parkingCard] = within(section).getAllByRole("article").map(card => within(card));
    expect(agendaCard.getByRole("heading", { name: "La vida en CafeRacer" })).toBeVisible();
    expect(agendaCard.getByText("Conoce los eventos y las salidas de la franquicia")).toBeVisible();
    expect(agendaCard.getByRole("link", { name: "Ver agenda" })).toHaveAttribute("href", "/agenda");
    expect(parkingCard.getByRole("heading", { name: "Aparcamiento para motos" })).toBeVisible();
    expect(parkingCard.getByText("Consulta el servicio de aparcamiento desde tu cuenta")).toBeVisible();
    expect(parkingCard.getByRole("link", { name: "Consultar aparcamiento" })).toHaveAttribute("href", parkingRoute);
    await userEvent.setup().click(within(section).getByRole("link", { name: label }));
    expect(await screen.findByRole("heading", { level, name: heading })).toBeVisible();
    expect(window.location.pathname).toBe(pathname);
    expect(new URLSearchParams(window.location.search).get("returnTo")).toBe(returnTo);
  });

  it.each([
    { state: "empty", services: [] },
    { state: "unavailable", services: [detail.services[1]] },
  ])("omits optional sections and shows the empty state when services are $state", async ({ services }) => {
    respond(makeEstablishmentDetail({ description: null, openingHours: null, contactPhone: null,
      contactEmail: null, operationalNotices: null, services })); renderPage();
    await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    expect(within(screen.getByRole("region", { name: detail.tradeName })).queryByRole("paragraph")).not.toBeInTheDocument();
    const about = within(screen.getByRole("region", { name: "Más que un café" }));
    expect(about.getByText(`En ${detail.tradeName} podrás disfrutar de la cultura de la moto en todas sus formas.`)).toBeVisible();
    for (const name of ["Horario", "Contacto", "Avisos del local"]) {
      expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument();
    }
    const visit = within(screen.getByRole("region", { name: "Planea tu visita" }));
    expect(visit.queryByRole("complementary")).not.toBeInTheDocument();
    expect(visit.queryByRole("separator")).not.toBeInTheDocument();
    expect(screen.getByText("No hay servicios disponibles para este establecimiento.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText(/null|undefined/)).not.toBeInTheDocument();
  });

  it.each([
    { field: "contactPhone", label: "Teléfono:", otherValue: detail.contactEmail, href: `mailto:${detail.contactEmail}` },
    { field: "contactEmail", label: "Mail:", otherValue: "+34 (910) 000-000", href: "tel:+34910000000" },
  ])("omits the empty $field field and links the available contact", async ({ field, label, otherValue, href }) => {
    respond(makeEstablishmentDetail({ contactPhone: "+34 (910) 000-000", [field]: null })); renderPage();
    const visit = within(await screen.findByRole("region", { name: "Planea tu visita" }));
    expect(visit.queryByText(label)).not.toBeInTheDocument();
    expect(visit.getByRole("link", { name: otherValue })).toHaveAttribute("href", href);
  });

  it("preserves stored address lines, closed days and the full text of notices in order", async () => {
    const address = "Dirección de prueba A\nMunicipio de prueba";
    const openingHours = "Lunes a viernes: 10:00–18:00\nSábado y domingo: cerrado";
    const operationalNotices = "Primer aviso.\n\nSegundo aviso, con más información.\nTercer aviso.";
    respond(makeEstablishmentDetail({ address, openingHours, operationalNotices })); renderPage();
    const visit = within(await screen.findByRole("region", { name: "Planea tu visita" }));
    expect(visit.getByText("Dirección de prueba A Municipio de prueba").textContent).toBe(address);
    expect(visit.getByText(/sábado y domingo: cerrado/i).textContent).toBe(openingHours);
    const notices = within(visit.getByRole("complementary", { name: "Avisos del local" }));
    expect(notices.getByRole("paragraph").textContent).toBe(operationalNotices);
  });

  it("renders the complete multiline public description safely as text", async () => {
    const text = "<script>private-marker</script>\n\nSegunda línea completa.";
    respond(makeEstablishmentDetail({ description: text })); renderPage();
    const hero = await screen.findByRole("region", { name: detail.tradeName });
    expect(within(hero).getByRole("paragraph").textContent).toBe(text);
    expect(document.querySelector("script")).toBeNull();
  });

  it.each(["inexistente", "inactivo"])("uses the same safe 404 state for %s", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(problem(404))); renderPage();
    expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("private-marker");
    expect(screen.getByRole("link", { name: /Volver a establecimientos/ })).toHaveAttribute("href", "/establecimientos");
    // Both are controlled 404 responses; this does not prepare inactive PostgreSQL rows.
  });

  it("treats a 400 identifier as a terminal input state without losing URL precision", async () => {
    window.history.replaceState(null, "", "/establecimientos/9223372036854775808");
    const mock = vi.fn().mockResolvedValue(problem(400)); vi.stubGlobal("fetch", mock); renderPage();
    expect(await screen.findByRole("heading", { name: "Dirección de establecimiento no válida" })).toBeVisible();
    expect(mock).toHaveBeenCalledWith("/api/v1/establishments/9223372036854775808", expect.any(Object));
    expect(within(screen.getByRole("main")).queryByRole("button")).not.toBeInTheDocument();
  });

  it.each(["http", "network", "structure"])("shows a retryable safe failure for %s", async kind => {
    const mock = vi.fn();
    if (kind === "network") mock.mockRejectedValue(new TypeError("private-marker"));
    else mock.mockResolvedValue(kind === "http" ? problem(500) : Response.json({ items: [] }));
    vi.stubGlobal("fetch", mock); renderPage();
    expect(await screen.findByRole("heading", { name: "No se ha podido cargar la ficha" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled();
    expect(document.body).not.toHaveTextContent("private-marker"); expect(mock).toHaveBeenCalledTimes(1);
  });

  it("manually retries once, disables repeat activation and replaces the error on success", async () => {
    let resolve;
    const mock = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockImplementation(async () => Response.json({ items: [] }));
    vi.stubGlobal("fetch", mock); renderPage();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(screen.getByRole("button", { name: "Reintentando…" })).toBeDisabled();
    resolve(Response.json(detail));
    expect(await screen.findByRole("heading", { level: 1, name: detail.tradeName })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mock.mock.calls.filter(([url]) => url === `/api/v1/establishments/${detail.id}`)).toHaveLength(2);
  });

  it("cancels a pending request on unmount", async () => {
    let signal;
    vi.stubGlobal("fetch", vi.fn().mockImplementation((_url, options) => {
      signal = options.signal; return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    }));
    const { unmount } = renderPage(); expect(signal.aborted).toBe(false); unmount();
    expect(signal.aborted).toBe(true);
    await waitFor(() => expect(client.getQueryState(["establishments", "detail", detail.id]).fetchStatus).toBe("idle"));
  });

  it("changes identifiers, aborts the previous query and never shows a late result under the new URL", async () => {
    let resolveFirst, firstSignal;
    const other = makeEstablishmentDetail({ id: "2", tradeName: "Otro local" });
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url, { signal }) => {
      if (url.endsWith(`/${detail.id}`)) {
        firstSignal = signal; return new Promise(resolve => { resolveFirst = resolve; });
      }
      return Promise.resolve(Response.json(other));
    }));
    renderPage({ navigation: true });
    await userEvent.setup().click(screen.getByRole("link", { name: "Otra ficha de prueba" }));
    expect(firstSignal.aborted).toBe(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Otro local" })).toBeVisible();
    await act(async () => { resolveFirst(Response.json(detail)); });
    expect(screen.queryByRole("heading", { name: detail.tradeName })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/establecimientos/2");
  });

  it("clears previous content while another identifier is loading", async () => {
    let resolve;
    const mock = respond(); renderPage({ navigation: true });
    await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    mock.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    await userEvent.setup().click(screen.getByRole("link", { name: "Otra ficha de prueba" }));
    expect(screen.queryByRole("heading", { name: detail.tradeName })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando establecimiento");
    resolve(Response.json(makeEstablishmentDetail({ id: "2", tradeName: "Otro local" })));
    expect(await screen.findByRole("heading", { name: "Otro local", level: 1 })).toBeVisible();
  });

  it("keeps prior data only for technical background failures", async () => {
    const mock = respond(); renderPage(); await screen.findByRole("heading", { name: detail.tradeName, level: 1 });
    mock.mockResolvedValue(problem(500));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "detail", detail.id] }); });
    expect(await screen.findByRole("alert")).toHaveTextContent("La información anterior puede haber cambiado");
    expect(screen.getByRole("heading", { name: detail.tradeName, level: 1 })).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("hides cached data when a subsequent request confirms a 404", async () => {
    const mock = respond(); renderPage(); await screen.findByRole("heading", { name: detail.tradeName, level: 1 });
    mock.mockResolvedValue(problem(404));
    await act(async () => { await client.invalidateQueries({ queryKey: ["establishments", "detail", detail.id] }); });
    expect(await screen.findByRole("heading", { name: "Establecimiento no disponible" })).toBeVisible();
    expect(screen.queryByText(detail.description)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: detail.tradeName })).not.toBeInTheDocument();
  });

  it("returns to the list using an intercepted Link", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async url => Response.json(url === "/api/v1/establishments"
      ? { items: [detail] } : detail)));
    renderPage(); await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    let click; document.addEventListener("click", event => { click = event; }, { once: true });
    await userEvent.setup().click(screen.getByRole("link", { name: /Volver a establecimientos/ }));
    expect(click.defaultPrevented).toBe(true); expect(window.location.pathname).toBe("/establecimientos");
    expect(await screen.findByRole("list", { name: "Establecimientos" })).toBeVisible();
  });

  it("retains public landmarks, active navigation and a keyboard-accessible skip link", async () => {
    respond(); renderPage(); await screen.findByRole("heading", { level: 1, name: detail.tradeName });
    expect(screen.getAllByRole("main")).toHaveLength(1);
    const nav = screen.getByRole("navigation", { name: "Navegación principal" });
    expect(within(nav).getByRole("link", { name: "Establecimientos" })).toHaveAttribute("aria-current", "page");
    const skip = screen.getByRole("link", { name: "Saltar al contenido" });
    expect(skip).toHaveAttribute("href", "#contenido"); await userEvent.setup().tab(); expect(skip).toHaveFocus();
  });
});
