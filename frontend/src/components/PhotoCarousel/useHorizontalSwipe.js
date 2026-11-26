import { useRef } from "react";

export default function useHorizontalSwipe(move) {
  const touch = useRef(null);
  return {
    onPointerDown(event) {
      if (event.pointerType === "touch" && event.isPrimary) touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    },
    onPointerUp(event) {
      const origin = touch.current;
      if (origin?.id !== event.pointerId) return;
      touch.current = null;
      const dx = event.clientX - origin.x, dy = event.clientY - origin.y;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
    },
    onPointerCancel() { touch.current = null; },
  };
}
