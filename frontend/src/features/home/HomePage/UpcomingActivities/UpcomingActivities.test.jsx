import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import UpcomingActivities from "./UpcomingActivities.jsx";

const summary = (id, type, startsAt, cancelled = false) => ({ id, type, title: `Actividad ${id}`, establishmentId: "7",
  establishmentName: "Local real", startsAt, expectedEndAt: "2099-07-02T12:00:00.000Z", cancelled,
  description: type === "event" ? "Descripción real" : null, meetingPoint: type === "ride" ? "Puerta norte" : null });
function page() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><UpcomingActivities /></MemoryRouter></QueryClientProvider>);
  return client;
}
afterEach(() => { vi.unstubAllGlobals(); });
describe("Próximas actividades", () => {
  it("renders three cards from the list before images arrive and links to both activity types", async () => {
    const past = { ...summary("1", "event", "2020-01-01T00:00:00.000Z"), expectedEndAt: "2020-01-02T00:00:00.000Z" };
    const cancelled = summary("3", "event", "2099-04-01T00:00:00.000Z", true);
    const one = summary("4", "event", "2099-05-31T22:30:00.000Z");
    const two = summary("5", "ride", "2099-06-01T10:00:00.000Z");
    const three = summary("6", "event", "2099-06-02T10:00:00.000Z");
    const four = summary("7", "event", "2099-06-03T10:00:00.000Z");
    let resolveImages;
    const fetch = vi.fn(async path => {
      if (path === "/api/v1/activities?type=all") return Response.json({ items: [past, cancelled, one, two, three, four] });
      if (path === "/api/v1/events/4/images") return new Promise(resolve => { resolveImages = resolve; });
      if (path === "/api/v1/organized-rides/5/images") return Response.json({ items: [] });
      if (path === "/api/v1/events/6/images") return new Response(null, { status: 503 });
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.stubGlobal("fetch", fetch); page();
    const cards = await screen.findAllByRole("article");
    expect(cards.map(card => within(card).getByRole("heading").textContent)).toEqual(["Actividad 4", "Actividad 5", "Actividad 6"]);
    expect(within(cards[0]).getByText("JUN")).toBeVisible();
    expect(within(cards[0]).getByText("01")).toBeVisible();
    expect(within(cards[0]).getByText("Local real")).toBeVisible();
    expect(within(cards[0]).getByText("Descripción real")).toBeVisible();
    expect(within(cards[1]).getByText("Puerta norte")).toBeVisible();
    expect(within(cards[1]).queryByText("Descripción real")).not.toBeInTheDocument();
    expect(within(cards[0]).getByRole("link")).toHaveAttribute("href", "/agenda/eventos/4");
    expect(within(cards[1]).getByRole("link")).toHaveAttribute("href", "/agenda/salidas/5");
    expect(within(cards[0]).queryByRole("img")).not.toBeInTheDocument();
    await waitFor(() => expect(fetch.mock.calls.map(([path]) => path).sort()).toEqual([
      "/api/v1/activities?type=all", "/api/v1/events/4/images", "/api/v1/events/6/images", "/api/v1/organized-rides/5/images",
    ]));
    resolveImages(Response.json({ items: [
      { fileId: "51", isPrimary: false, sortOrder: 1 }, { fileId: "52", isPrimary: true, sortOrder: 2 },
    ] }));
    const image = await within(cards[0]).findByRole("img", { name: "Imagen principal de Actividad 4" });
    expect(image).toHaveAttribute("src", "/api/v1/images/52/content?resourceType=event&resourceId=4&variant=thumbnail");
    expect(await within(cards[1]).findByText("Sin imagen")).toBeVisible();
    expect(await within(cards[2]).findByText("Sin imagen")).toBeVisible();
    fireEvent.error(image);
    expect(await within(cards[0]).findByText("Sin imagen")).toBeVisible();
    expect(fetch.mock.calls.every(([, options]) => options.signal instanceof AbortSignal)).toBe(true);
    const user = userEvent.setup(); await user.tab(); await user.tab();
    expect(within(cards[0]).getByRole("link")).toHaveFocus();
  });
  it("shows an activity already in progress and excludes ended or cancelled activities", async () => {
    const now = Date.now();
    const instant = offset => new Date(now + offset).toISOString();
    const ended = { ...summary("1", "event", instant(-7200000)), expectedEndAt: instant(-3600000) };
    const active = { ...summary("2", "event", instant(-3600000)), expectedEndAt: instant(3600000) };
    const cancelled = { ...summary("3", "event", instant(-1800000), true), expectedEndAt: instant(3600000) };
    const future = { ...summary("4", "event", instant(7200000)), expectedEndAt: instant(10800000) };
    const fetch = vi.fn(async path => {
      if (path === "/api/v1/activities?type=all") return Response.json({ items: [ended, active, cancelled, future] });
      if (["/api/v1/events/2/images", "/api/v1/events/4/images"].includes(path)) return Response.json({ items: [] });
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.stubGlobal("fetch", fetch); page();
    const cards = await screen.findAllByRole("article");
    expect(cards.map(card => within(card).getByRole("heading").textContent)).toEqual(["Actividad 2", "Actividad 4"]);
    expect(within(cards[0]).getByRole("link")).toHaveAttribute("href", "/agenda/eventos/2");
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
  });
  it("removes an activity when its expected end is reached", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2030-06-01T10:00:00.000Z"));
      const item = { ...summary("2", "event", "2030-06-01T09:00:00.000Z"), expectedEndAt: "2030-06-01T10:00:01.000Z" };
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      client.setQueryData(["activities", "list", "all"], { items: [item] });
      const view = render(<QueryClientProvider client={client}><MemoryRouter><UpcomingActivities /></MemoryRouter></QueryClientProvider>);
      expect(screen.getByRole("heading", { name: "Actividad 2" })).toBeVisible();
      act(() => { vi.advanceTimersByTime(1001); });
      expect(screen.queryByRole("heading", { name: "Actividad 2" })).not.toBeInTheDocument();
      expect(screen.getByText("No hay próximas actividades disponibles.")).toBeVisible();
      view.unmount();
      client.clear();
    } finally { vi.useRealTimers(); }
  });
  it("shows loading then empty without requesting details", async () => {
    let resolve; vi.stubGlobal("fetch", vi.fn(() => new Promise(r => { resolve = r; }))); page();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando próximas actividades");
    expect(screen.getByRole("link", { name: "Ver toda la agenda" })).toHaveAttribute("href", "/agenda");
    resolve(Response.json({ items: [] }));
    expect(await screen.findByText("No hay próximas actividades disponibles.")).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("reports list failures and allows retry", async () => {
    const item = summary("4", "event", "2099-05-31T22:30:00.000Z");
    const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ items: [item] }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se han podido cargar");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "Actividad 4" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetch.mock.calls.slice(0, 2).map(([path]) => path)).toEqual([
      "/api/v1/activities?type=all", "/api/v1/activities?type=all",
    ]);
  });
});
