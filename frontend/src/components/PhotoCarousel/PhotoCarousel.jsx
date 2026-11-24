import { Children, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./PhotoCarousel.module.css";

const desktop = "(min-width: 64rem)";
const swipeThreshold = 40;
const placeholderRatio = 4 / 3;
const getVisibleCount = () => window.matchMedia?.(desktop).matches ? 2 : 1;
const getServerVisibleCount = () => 1;
const sum = values => values.reduce((total, value) => total + value, 0);

function fitWidths(widths, available) {
  const total = sum(widths);
  const excess = total - available;
  if (excess <= 0) return widths;

  const share = excess / widths.length;
  const trimmed = widths.map(width => width - share);
  // A proportional reduction keeps both boxes positive when an equal cut cannot.
  return trimmed.every(width => width > 0) ? trimmed : widths.map(width => width * available / total);
}

function measureLayout(ratios, index, count, { width, height, gap }) {
  const natural = ratios.map(ratio => ratio * height);
  const gaps = (count - 1) * gap;
  const fitted = fitWidths(natural.slice(index, index + count), width - gaps);
  const widths = [...natural];
  widths.splice(index, count, ...fitted);
  return {
    widths,
    viewport: sum(fitted) + gaps,
    offset: sum(natural.slice(0, index)) + index * gap,
  };
}

function subscribe(onChange) {
  const media = window.matchMedia?.(desktop);
  media?.addEventListener("change", onChange);
  return () => media?.removeEventListener("change", onChange);
}

export default function PhotoCarousel({ label, children }) {
  const slides = Children.toArray(children);
  const visible = useSyncExternalStore(subscribe, getVisibleCount, getServerVisibleCount);
  const [start, setStart] = useState(0);
  const [ratios, setRatios] = useState({});
  const [animate, setAnimate] = useState(false);
  const [limits, setLimits] = useState(null);
  const available = useRef(null);
  const track = useRef(null);
  const region = useRef(null);
  const previous = useRef(null);
  const next = useRef(null);
  const touch = useRef(null);
  const last = Math.max(0, slides.length - visible);
  const index = Math.min(start, last);
  const count = Math.min(slides.length, visible);
  const hasSlides = count > 0;

  useLayoutEffect(() => {
    if (!hasSlides || typeof ResizeObserver === "undefined") return;

    const column = available.current;
    const strip = track.current;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      const style = getComputedStyle(strip);
      const height = parseFloat(style.blockSize);
      const gap = parseFloat(style.columnGap);
      if (!width || !height || !Number.isFinite(gap)) return;
      setLimits(current => current?.width === width && current.height === height && current.gap === gap
        ? current : { width, height, gap });
    });
    observer.observe(column);
    return () => observer.disconnect();
  }, [hasSlides]);

  function move(step) {
    const target = Math.min(last, Math.max(0, index + step));
    if (target === index) return;
    const focused = document.activeElement;
    if ((target === 0 && focused === previous.current) || (target === last && focused === next.current)) {
      region.current.focus({ preventScroll: true });
    }
    setAnimate(true);
    setStart(target);
  }

  function onImageLoad({ target }) {
    if (target.tagName !== "IMG" || !target.naturalWidth || !target.naturalHeight) return;
    const key = target.closest("[data-slide-key]")?.dataset.slideKey;
    const ratio = target.naturalWidth / target.naturalHeight;
    if (key === undefined || ratios[key] === ratio) return;
    setAnimate(false);
    setRatios(current => ({ ...current, [key]: ratio }));
  }

  function onKeyDown(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  }

  function onPointerDown(event) {
    if (event.pointerType === "touch" && event.isPrimary) {
      touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }

  function onPointerUp(event) {
    const origin = touch.current;
    if (origin?.id !== event.pointerId) return;
    touch.current = null;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.abs(dx) >= swipeThreshold && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
  }

  if (!hasSlides) return null;

  const slideRatios = slides.map(slide => ratios[slide.key] ?? placeholderRatio);
  const layout = limits && measureLayout(slideRatios, index, count, limits);

  return (
    <div className={styles.available} ref={available}>
      <section className={styles.carousel} ref={region} aria-label={label} aria-roledescription="carrusel"
        data-animate={animate || undefined} data-paired={count === 2 || undefined} onLoadCapture={onImageLoad}
        style={layout ? { "--window-width": `${layout.viewport}px`, "--track-offset": `${layout.offset}px` } : undefined}
        tabIndex={last > 0 ? 0 : undefined} onKeyDown={last > 0 ? onKeyDown : undefined}>
        <div className={styles.viewport} onPointerDown={onPointerDown} onPointerUp={onPointerUp}
          onPointerCancel={() => { touch.current = null; }}>
          <ul className={styles.track} ref={track} role="list" aria-label={label}>
            {slides.map((slide, position) => {
              const outside = position < index || position >= index + visible;
              return <li key={slide.key} data-slide-key={slide.key} className={styles.slide}
                style={layout ? { "--slide-width": `${layout.widths[position]}px` } : undefined}
                inert={outside} aria-hidden={outside || undefined}>
                {slide}
              </li>;
            })}
          </ul>
        </div>
        {index > 0 && <button ref={previous} type="button" className={`${styles.control} ${styles.previous}`}
          aria-label="Ver fotografía anterior" onClick={() => move(-1)} />}
        {index < last && <button ref={next} type="button" className={`${styles.control} ${styles.next}`}
          aria-label="Ver fotografía siguiente" onClick={() => move(1)} />}
        {last > 0 && <p className={styles.announcement} role="status">
          {visible === 1 ? `Fotografía ${index + 1} de ${slides.length}` : `Fotografías ${index + 1} a ${index + visible} de ${slides.length}`}
        </p>}
      </section>
    </div>
  );
}
