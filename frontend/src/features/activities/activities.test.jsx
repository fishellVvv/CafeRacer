import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../app/App/App.jsx";
import { getActivities } from "./activities.js";

const event = { type: "event", id: "9007199254740993", title: "Encuentro", establishmentId: "7",
  establishmentName: "Local", startsAt: "2035-06-01T10:00:00.000Z", expectedEndAt: "2035-06-01T12:00:00.000Z", cancelled: false,
  description: "Descripción evento" };
const eventSummary = { ...event, meetingPoint: null };
const ride = { ...event, type: "ride", id: "2", title: "Salida", cancelled: true, description: null, meetingPoint: "Puerta" };
const eventDetail = { ...event, accessMode: "registered_users", capacity: 4,
  creditCost: 0, registrationStartsAt: "2035-05-01T10:00:00.000Z", registrationEndsAt: "2035-05-31T10:00:00.000Z", availablePlaces: 3 };
const route = { id: "9007199254740994", name: "Ruta privada", shortDescription: null, geographicArea: null,
  approximateDistanceKm: 25.5, estimatedDurationMinutes: null, difficulty: "easy", routeType: "linear",
  offroadPercentage: null, hasGpx: true, fullDescription: null, points: [
    { id: "31", sortOrder: 1, role: "departure", name: "Inicio", latitude: 40, longitude: -3, establishmentId: null },
    { id: "32", sortOrder: 3, role: "arrival", name: null, latitude: 41, longitude: -4, establishmentId: null },
  ] };
const rideDetail = { ...ride, participationConditions: "Llevar casco",
  capacity: 2, creditCost: 4, registrationStartsAt: eventDetail.registrationStartsAt,
  registrationEndsAt: eventDetail.registrationEndsAt, availablePlaces: 1, route };
let client;
function page(path = "/agenda", session = true) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (session) client.setQueryData(["auth", "session"], { authenticated: false, user: null });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></QueryClientProvider>);
}
afterEach(() => { client?.clear(); vi.unstubAllGlobals(); });

describe("IF-06/IF-07/IF-08 public activity views", () => {
  it("shows Madrid times and ride meeting point, including dates across local midnight", async () => {
    const overnight = { ...ride, startsAt: "2035-06-01T21:30:00Z", expectedEndAt: "2035-06-02T00:15:00Z" };
    const fetch = vi.fn(async url => Response.json(url.endsWith("/images") ? { items: [] } : { items: [eventSummary, overnight] }));
    vi.stubGlobal("fetch", fetch); page();
    const eventCard = await screen.findByRole("link", { name: "Ver evento: Encuentro" });
    expect(within(eventCard).getByText("Inicio")).toBeVisible();
    expect(within(eventCard).getByText("12:00")).toBeVisible();
    expect(within(eventCard).getByText("14:00")).toBeVisible();
    expect(within(eventCard).queryByText("Punto de encuentro")).not.toBeInTheDocument();
    const rideCard = screen.getByRole("link", { name: "Ver salida: Salida" });
    expect(within(rideCard).getByText("Salida", { selector: "dt" })).toBeVisible();
    expect(within(rideCard).getByText("Regreso previsto")).toBeVisible();
    expect(within(rideCard).getByText("01/06/2035 · 23:30")).toBeVisible();
    expect(within(rideCard).getByText("02/06/2035 · 02:15")).toBeVisible();
    expect(within(rideCard).getByText("Puerta")).toBeVisible();
    expect(fetch.mock.calls.map(([url]) => url).filter(url => url.startsWith("/api/v1/activities"))).toEqual(["/api/v1/activities?type=all"]);
  });
  it("loads the agenda, keeps API order and filters using only confirmed values", async () => {
    const fetch = vi.fn(async url => Response.json({ items: url.endsWith("events") ? [eventSummary]
      : url.endsWith("rides") ? [ride] : [ride, eventSummary] }));
    vi.stubGlobal("fetch", fetch); page();
    const list = await screen.findByRole("list", { name: "Actividades" });
    expect(within(list).getAllByRole("heading").map(h => h.textContent)).toEqual(["Salida", "Encuentro"]);
    expect(within(list).getByText(/Salida organizada · Local · Cancelada/)).toBeVisible();
    expect(within(list).getByRole("link", { name: "Ver evento: Encuentro" })).toHaveAttribute("href", `/agenda/eventos/${event.id}`);
    expect(within(list).getByRole("link", { name: "Ver salida: Salida" })).toHaveAttribute("href", "/agenda/salidas/2");
    await userEvent.setup().click(screen.getByRole("button", { name: "Eventos" }));
    expect(await screen.findByRole("link", { name: "Ver evento: Encuentro" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ver salida: Salida" })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Salidas" }));
    expect(await screen.findByRole("link", { name: "Ver salida: Salida" })).toBeVisible();
    expect(fetch.mock.calls.map(([url]) => url).filter(url => !url.endsWith("/images"))).toEqual([
      "/api/v1/activities?type=all", "/api/v1/activities?type=events", "/api/v1/activities?type=rides",
    ]);
    expect(within(await screen.findByRole("list", { name: "Actividades" })).getByLabelText(/2035/u)).toBeVisible();
  });

  it.each([
    ["event without description", { ...eventSummary, description: null }],
    ["event with a meeting point", { ...eventSummary, meetingPoint: "Puerta" }],
    ["event without the meeting point field", event],
    ["ride with a blank description", { ...ride, description: " " }],
    ["ride without a valid meeting point", { ...ride, meetingPoint: " " }],
  ])("rejects a summary with invalid fields: %s", async (_label, item) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [item] })));
    await expect(getActivities("all", { signal: new AbortController().signal })).rejects.toThrow("Respuesta de la API no válida.");
  });

  it("navigates from the catalogue to an event and back, showing reservation data without a reservation button", async () => {
    vi.stubGlobal("fetch", vi.fn(async url => Response.json(url.startsWith("/api/v1/activities") ? { items: [eventSummary] } : eventDetail)));
    page();
    await userEvent.setup().click(await screen.findByRole("link", { name: "Ver evento: Encuentro" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Encuentro" })).toBeVisible();
    expect(screen.getAllByText("Descripción evento")).toHaveLength(2);
    expect(screen.getByText("Usuarios registrados")).toBeVisible();
    expect(screen.getByText("0 créditos")).toBeVisible();
    expect(screen.queryByRole("button", { name: /reservar|inscribir/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Local" })).toHaveAttribute("href", "/establecimientos/7");
    await userEvent.setup().click(screen.getByRole("link", { name: "Volver a agenda" }));
    expect(await screen.findByRole("heading", { name: "Próximas actividades" })).toBeVisible();
  });

  it("presents an informational event without registration fields", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...eventDetail, accessMode: "informational",
      capacity: null, creditCost: null, registrationStartsAt: null, registrationEndsAt: null, availablePlaces: null })));
    page(`/agenda/eventos/${event.id}`);
    expect(await screen.findByText("Informativo")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Condiciones de inscripción" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reservar/i })).not.toBeInTheDocument();
  });

  it("shows a cancelled, finished ride and its private route without linking or downloading it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...rideDetail, startsAt: "2020-06-01T10:00:00Z",
      expectedEndAt: "2020-06-01T12:00:00Z", registrationStartsAt: "2020-05-01T10:00:00Z", registrationEndsAt: "2020-05-31T10:00:00Z",
      privateField: "private-marker", route: { ...route, storageLocator: "private-marker" } })));
    page("/agenda/salidas/2");
    expect(await screen.findByRole("heading", { name: "Salida", level: 1 })).toBeVisible();
    expect(screen.getByText("Actividad cancelada")).toBeVisible();
    expect(screen.getByText("Actividad finalizada")).toBeVisible();
    expect(screen.getByText("Llevar casco")).toBeVisible();
    expect(screen.getByText("Puerta")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Datos de la ruta" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Inicio" })).toBeVisible();
    expect(screen.getByText("40.00000, -3.00000")).toBeVisible();
    expect(screen.getByText("Llegada")).toBeVisible();
    expect(screen.queryByRole("link", { name: /ruta privada/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /descargar/i })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("private-marker");
  });

  it("presents a genuine empty agenda, loading state and retry after an HTTP error", async () => {
    let resolve;
    const fetch = vi.fn().mockImplementationOnce(() => new Promise(done => { resolve = done; }))
      .mockResolvedValueOnce(new Response("private-marker", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    vi.stubGlobal("fetch", fetch); page();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando agenda");
    resolve(Response.json({ items: [] }));
    expect(await screen.findByText("No hay actividades disponibles para este filtro.")).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Eventos" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar la agenda");
    expect(document.body).not.toHaveTextContent("private-marker");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("No hay actividades disponibles para este filtro.")).toBeVisible();
  });

  it.each(["/agenda/eventos/7", "/agenda/salidas/7"])("presents a safe 404 for %s", async path => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ detail: "private-marker" }, { status: 404 })));
    page(path);
    expect(await screen.findByRole("heading", { name: "Actividad no disponible" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("private-marker");
  });

  it.each([
    { ...eventDetail, id: 7 }, { ...eventDetail, registrationEndsAt: null }, { ...eventDetail, startsAt: "2035-02-30T10:00:00Z" },
    { ...eventDetail, accessMode: "informational" }, { ...eventDetail, availablePlaces: "3" },
  ])("rejects an invalid event representation", async body => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(body))); page(`/agenda/eventos/${event.id}`);
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Encuentro" })).not.toBeInTheDocument();
  });

  it("rejects an invalid nested route and never shows private response fields", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...rideDetail, route: { ...route, points: [...route.points].reverse() },
      secret: "private-marker" })));
    page("/agenda/salidas/2");
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(document.body).not.toHaveTextContent("private-marker");
  });

  it("remains public when the independent session check fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async url => {
      if (url === "/api/v1/auth/session") throw new TypeError("offline");
      return Response.json({ items: [eventSummary] });
    }));
    page("/agenda", false);
    expect(await screen.findByRole("link", { name: "Ver evento: Encuentro" })).toBeVisible();
  });
});
