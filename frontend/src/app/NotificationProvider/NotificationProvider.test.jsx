import { useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NotificationProvider from "./NotificationProvider.jsx";
import { useNotification } from "./useNotification.js";

function Actions() {
  const notify = useNotification();
  return <>
    <button onClick={() => notify({ type: "success", message: "Éxito confirmado." })}>Éxito</button>
    <button onClick={() => notify({ message: "Información temporal." })}>Información</button>
    <button onClick={() => notify({ type: "error", message: "Ocurrió un error." })}>Error</button>
  </>;
}

function mount() {
  return render(<NotificationProvider><Actions /></NotificationProvider>);
}

const advance = ms => act(() => vi.advanceTimersByTime(ms));
const send = name => fireEvent.click(screen.getByRole("button", { name }));
const close = () => screen.getByRole("button", { name: "Cerrar notificación" });

describe("transient and persistent notifications", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it.each([["Éxito", "Éxito confirmado."], ["Información", "Información temporal."]])("announces %s without taking focus and leaves after four seconds", (name, message) => {
    mount();
    const trigger = screen.getByRole("button", { name });
    trigger.focus();
    send(name);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(message);
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(trigger).toHaveFocus();
    advance(3999);
    expect(status.closest("[data-closing]")).toBeNull();
    advance(1);
    expect(status.closest("[data-closing]")).not.toBeNull();
    advance(200);
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps errors until manual dismissal and announces them as alerts", () => {
    mount();
    send("Error");
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent("Ocurrió un error.");
    send("Información");
    advance(12000);
    expect(error).toBeVisible();
    fireEvent.click(close());
    advance(200);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("pauses dismissal while the close button has focus and cleans a restarted timeout on unmount", () => {
    const { unmount } = mount();
    send("Éxito");
    fireEvent.focusIn(close());
    advance(8000);
    expect(screen.getByRole("status")).toBeVisible();
    fireEvent.focusOut(close());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the previous dismissal timer when replacing a notification during its exit", () => {
    mount();
    send("Éxito");
    advance(4000);
    send("Información");
    advance(200);
    expect(screen.getByRole("status")).toHaveTextContent("Información temporal.");
    expect(vi.getTimerCount()).toBe(1);
  });

  it("places one notification inside the active nested dialog and restores it when the dialog closes", async () => {
    const { rerender } = render(<NotificationProvider><Actions /><dialog open aria-label="Principal"><dialog open aria-label="Secundario" /></dialog></NotificationProvider>);
    send("Éxito");
    expect(within(screen.getByRole("dialog", { name: "Secundario" })).getByRole("status")).toHaveTextContent("Éxito confirmado.");
    advance(2000);
    rerender(<NotificationProvider><Actions /><dialog open aria-label="Principal" /></NotificationProvider>);
    await act(async () => {});
    expect(within(screen.getByRole("dialog", { name: "Principal" })).getByRole("status")).toHaveTextContent("Éxito confirmado.");
    expect(screen.getAllByText("Éxito confirmado.")).toHaveLength(1);
    rerender(<NotificationProvider><Actions /></NotificationProvider>);
    await act(async () => {});
    expect(screen.getByRole("status")).toHaveTextContent("Éxito confirmado.");
    advance(2000);
    expect(screen.getByRole("status").closest("[data-closing]")).not.toBeNull();
  });

  it("keeps a notification connected when its dialog closes in the same update", async () => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "showPopover");
    const show = vi.fn(function () {
      if (!this.isConnected) throw new DOMException("Disconnected popover", "InvalidStateError");
    });
    Object.defineProperty(HTMLElement.prototype, "showPopover", { configurable: true, value: show });
    function DialogAction() {
      const [open, setOpen] = useState(true);
      const notify = useNotification();
      return open && <dialog open aria-label="Edición"><button onClick={() => {
        notify({ type: "success", message: "Cambios guardados." }); setOpen(false);
      }}>Guardar y cerrar</button></dialog>;
    }
    try {
      render(<NotificationProvider><DialogAction /></NotificationProvider>);
      fireEvent.click(screen.getByRole("button", { name: "Guardar y cerrar" }));
      await act(async () => {});
      expect(screen.queryByRole("dialog", { name: "Edición" })).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Cambios guardados.");
      expect(screen.getByRole("status").isConnected).toBe(true);
      expect(screen.getAllByText("Cambios guardados.")).toHaveLength(1);
      expect(show).toHaveBeenCalled();
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, "showPopover", original);
      else delete HTMLElement.prototype.showPopover;
    }
  });
});
