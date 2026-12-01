import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import PointsEditor from "./PointsEditor.jsx";

const points = [{ id: "9007199254740993", sortOrder: 10, role: "departure", name: "Inicio", latitude: 40, longitude: -3, establishmentId: null },
  { id: "22", sortOrder: 90, role: "arrival", name: "Final", latitude: 40, longitude: -3, establishmentId: "7" }];

it("edita, añade, reordena sin perder identidades y elimina puntos", async () => {
  const user = userEvent.setup(), changed = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><PointsEditor points={points} published={false} onDirty={changed} onClose={vi.fn()} /></QueryClientProvider>);
  expect(screen.getByRole("group", { name: /9007199254740993/u })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Bajar punto 1" }));
  const groups = screen.getAllByRole("group");
  expect(groups[0]).toHaveAccessibleName("Punto 1 · ID 22");
  expect(within(groups[0]).getByLabelText("Posición")).toHaveValue("10");
  expect(within(groups[1]).getByLabelText("Posición")).toHaveValue("90");
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  const added = screen.getByRole("group", { name: "Punto 3 · Nuevo" });
  await user.type(within(added).getByLabelText("Nombre"), "Paso");
  await user.type(within(added).getByLabelText("Latitud"), "40");
  await user.type(within(added).getByLabelText("Longitud"), "-3");
  await user.click(screen.getByRole("button", { name: "Eliminar punto 3" }));
  expect(screen.queryByRole("group", { name: "Punto 3 · Nuevo" })).not.toBeInTheDocument();
  expect(changed).toHaveBeenCalledWith(true);
});

it("presenta errores accesibles y permite descartar", async () => {
  const user = userEvent.setup(), close = vi.fn(), changed = vi.fn();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<QueryClientProvider client={new QueryClient()}><PointsEditor points={[]} published onDirty={changed} onClose={close} /></QueryClientProvider>);
  await user.click(screen.getByRole("button", { name: "Añadir punto" }));
  await user.click(screen.getByRole("button", { name: "Comprobar recorrido" }));
  expect(screen.getByRole("alert")).toHaveTextContent("coordenadas");
  expect(screen.getByRole("alert")).toHaveTextContent("salida inicial");
  await user.click(screen.getByRole("button", { name: "Descartar recorrido" }));
  expect(close).toHaveBeenCalledOnce(); expect(changed).toHaveBeenLastCalledWith(false); confirm.mockRestore();
});

it("reordena el editor compacto y valida únicamente al intentar guardar", async () => {
  const user = userEvent.setup(), changed = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><PointsEditor compact points={points} published={false} onDirty={changed} onClose={vi.fn()} /></QueryClientProvider>);
  expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Bajar punto 1" }));
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1, 3);
  expect(within(rows[0]).getByLabelText("Nombre del punto 1")).toHaveValue("Final");
  expect(within(rows[0]).getByText("01")).toBeVisible();
  expect(within(rows[0]).getByText("Salida")).toBeVisible();
  expect(within(rows[1]).getByText("02")).toBeVisible();
  expect(within(rows[1]).getByText("Llegada")).toBeVisible();
  expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
  await user.clear(within(rows[0]).getByLabelText("Latitud del punto 1"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(screen.getByRole("alert")).toHaveTextContent("coordenadas");
  await user.type(within(rows[0]).getByLabelText("Latitud del punto 1"), "40");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("asocia el origen con sus datos y preserva otra asociación", async () => {
  const user = userEvent.setup(), client = new QueryClient();
  client.setQueryData(["establishments", "list"], { items: [{ id: "7", tradeName: "Local", latitude: 40.1, longitude: -3.2 }] });
  render(<QueryClientProvider client={client}><PointsEditor compact points={[points[0], { ...points[1], establishmentId: "8" }]} establishmentId="7" onDirty={vi.fn()} onClose={vi.fn()} /></QueryClientProvider>);
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1, 3);
  await user.click(within(rows[0]).getByRole("checkbox", { name: "Establecimiento del punto 1" }));
  expect(within(rows[0]).getByLabelText("Nombre del punto 1")).toHaveValue("Local");
  expect(within(rows[0]).getByLabelText("Latitud del punto 1")).toHaveValue("40.1");
  expect(within(rows[0]).getByLabelText("Longitud del punto 1")).toHaveAttribute("readonly");
  expect(within(rows[1]).getByRole("checkbox", { name: /Otro establecimiento asociado/u })).toBeDisabled();
  await user.click(within(rows[0]).getByRole("checkbox", { name: "Establecimiento del punto 1" }));
  expect(within(rows[0]).getByLabelText("Nombre del punto 1")).toHaveValue("Local");
  expect(within(rows[0]).getByLabelText("Nombre del punto 1")).not.toHaveAttribute("readonly");
});
