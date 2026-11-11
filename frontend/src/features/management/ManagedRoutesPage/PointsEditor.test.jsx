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
