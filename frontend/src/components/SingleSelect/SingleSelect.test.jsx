import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import SingleSelect from "./SingleSelect.jsx";

function Example() {
  const [value, setValue] = useState("one");
  return <><SingleSelect label="Categoría" value={value} onChange={setValue} options={[{ value: "one", label: "Uno" }, { value: "two", label: "Dos" }, { value: "three", label: "Tres" }]} /><button>Fuera</button></>;
}

it("selecciona con teclado, conserva el foco y permite cancelar con Escape", async () => {
  const user = userEvent.setup(); render(<Example />);
  const control = screen.getByRole("combobox", { name: "Categoría" });
  await user.tab(); expect(control).toHaveFocus(); await user.keyboard("{Enter}");
  expect(within(screen.getByRole("listbox")).getByRole("option", { name: "Uno" })).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{ArrowDown}{Enter}"); expect(control).toHaveTextContent("Dos"); expect(control).toHaveFocus();
  await user.keyboard("{ }{End}{Escape}"); expect(control).toHaveTextContent("Dos");
  await user.keyboard("{Enter}"); expect(screen.getByRole("option", { name: "Dos" })).toHaveAttribute("aria-selected", "true");
  await user.click(screen.getByRole("button", { name: "Fuera" })); expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});
