import { useCallback, useLayoutEffect, useRef, useState } from "react";

export default function useThumbnailNavigation(count, adaptive = false, enabled = true) {
  const viewport = useRef(null), track = useRef(null), region = useRef(null), previous = useRef(null), next = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const isVertical = useCallback(() => adaptive && track.current && getComputedStyle(track.current).flexDirection === "column", [adaptive]);
  const update = useCallback(() => {
    const element = viewport.current;
    if (!element) return;
    const vertical = isVertical();
    const offset = vertical ? element.scrollTop : element.scrollLeft;
    const size = vertical ? element.clientHeight : element.clientWidth;
    const total = vertical ? element.scrollHeight : element.scrollWidth;
    const start = offset <= 1, end = offset + size >= total - 1;
    if ((start && document.activeElement === previous.current) || (end && document.activeElement === next.current)) region.current?.focus({ preventScroll: true });
    setEdges(current => current.start === start && current.end === end ? current : { start, end });
  }, [isVertical]);
  useLayoutEffect(() => {
    if (!enabled || !viewport.current) return;
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (observer) { observer.observe(viewport.current); observer.observe(track.current); }
    update();
    return () => observer?.disconnect();
  }, [count, enabled, update]);
  function move(direction) {
    const element = viewport.current;
    if (!element) return;
    const vertical = isVertical();
    element.scrollBy({ [vertical ? "top" : "left"]: direction * (vertical ? element.clientHeight : element.clientWidth), behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function onKeyDown(event) {
    if (event.target !== region.current) return;
    const [backward, forward] = isVertical() ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
    if (event.key !== backward && event.key !== forward) return;
    event.preventDefault();
    move(event.key === backward ? -1 : 1);
  }
  return { viewport, track, region, previous, next, edges, update, move, onKeyDown };
}
