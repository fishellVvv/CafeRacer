import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import OccupancyIndicator from "./OccupancyIndicator.jsx";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("displays accessible occupancy and switches when segments would be too narrow", () => {
  let width = 120, resize;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width }));
  vi.stubGlobal("ResizeObserver", class { constructor(callback) { resize = callback; } observe() {} disconnect() {} });
  const { container, rerender } = render(<OccupancyIndicator capacity={10} availablePlaces={3} />);
  const bar = screen.getByRole("progressbar", { name: "Ocupación: 7 de 10 plazas" });
  expect(bar).toHaveAttribute("aria-valuenow", "7");
  expect(bar.querySelectorAll(":scope > span > span")).toHaveLength(10);
  width = 60; act(() => resize());
  expect(container.querySelector('[style*="width: 70%"]')).not.toBeNull();
  width = 120; rerender(<OccupancyIndicator capacity={1000} availablePlaces={250} />); act(() => resize());
  expect(screen.getByRole("progressbar", { name: "Ocupación: 750 de 1000 plazas" })).toHaveAttribute("aria-valuemax", "1000");
  expect(container.querySelector('[style*="width: 75%"]')).not.toBeNull();
});
