import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import OpeningHoursEditor from "./OpeningHoursEditor.jsx";
import { formatOpeningHours, parseOpeningHours } from "./openingHours.js";

describe("opening hours", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it("switches shared headings according to the measured row layout", () => {
    let resize;
    vi.stubGlobal("ResizeObserver", class { constructor(callback) { resize = callback; } observe() {} disconnect() {} });
    render(<OpeningHoursEditor initialValue={"Lunes: 08:00–01:00.\nMartes: 09:00–02:00."} onChange={vi.fn()} />);
    const editor = screen.getByRole("group", { name: "Horarios" });
    const row = screen.getByRole("group", { name: "Horario 1" });
    const controls = [...row.children].filter(element => element.tagName !== "LEGEND");
    expect(editor.className).toContain("singleRow");
    vi.spyOn(controls[1], "getBoundingClientRect").mockReturnValue({ bottom: 20 });
    act(() => resize());
    expect(editor.className).not.toContain("singleRow");
    vi.spyOn(controls[1], "getBoundingClientRect").mockReturnValue({ bottom: 0 });
    act(() => resize());
    expect(editor.className).toContain("singleRow");
  });
  it("keeps each row's fields accessible in the requested order", () => {
    render(<OpeningHoursEditor initialValue={"Lunes: 08:00–01:00.\nMartes: 09:00–02:00."} onChange={vi.fn()} />);
    for (const row of screen.getAllByRole("group", { name: /^Horario \d$/u })) {
      const fields = within(row);
      const start = fields.getByLabelText("Apertura"), end = fields.getByLabelText("Cierre");
      const days = fields.getByRole("group", { name: /Días del horario/u });
      expect(start.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(end.compareDocumentPosition(days) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(fields.getByRole("checkbox", { name: "Vísperas de festivo" })).toBeEnabled();
    }
  });
  it("recovers ranges, overnight hours and holidays without changing stored text", () => {
    const value = "Domingo a jueves: 08:00–01:00.\nViernes, sábados y vísperas de festivo: 08:00–02:00.\nLunes a viernes, de 10:00 a 20:00";
    const blocks = parseOpeningHours(value);
    expect(blocks.map(block => block.days)).toEqual([[6, 0, 1, 2, 3], [4, 5], [0, 1, 2, 3, 4]]);
    expect(blocks[1].eve).toBe(true);
    expect(formatOpeningHours(blocks)).toBe(value);
  });

  it("keeps unrecognised text intact while editing a structured block", async () => {
    const user = userEvent.setup(), onChange = vi.fn();
    render(<OpeningHoursEditor initialValue={"Lunes: 08:00–01:00.\nCerrado por vacaciones"} onChange={onChange} />);
    await user.click(within(screen.getByRole("group", { name: "Días del horario 1" })).getByRole("button", { name: "Martes" }));
    expect(onChange).toHaveBeenLastCalledWith("Lunes y martes: 08:00–01:00.\nCerrado por vacaciones", true);
    expect(screen.getByText(/Horario original no interpretable/)).toHaveTextContent("Cerrado por vacaciones");
  });

  it("requires a day or holiday eve and both times before accepting a new block", async () => {
    const user = userEvent.setup(), onChange = vi.fn();
    render(<OpeningHoursEditor initialValue="" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Añadir horario" }));
    expect(onChange).toHaveBeenLastCalledWith(null, false);
    await user.click(screen.getByRole("button", { name: "Viernes" }));
    await user.type(screen.getByLabelText("Apertura"), "08:00");
    await user.type(screen.getByLabelText("Cierre"), "01:00");
    expect(onChange).toHaveBeenLastCalledWith("Viernes: 08:00–01:00.", true);
    await user.click(screen.getByRole("button", { name: "Eliminar horario 1" }));
    expect(onChange).toHaveBeenLastCalledWith("", true);
  });
});
