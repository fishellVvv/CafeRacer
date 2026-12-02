import { useLayoutEffect, useRef, useState } from "react";
import styles from "./OccupancyIndicator.module.css";

export default function OccupancyIndicator({ capacity, availablePlaces }) {
  const occupied = capacity - availablePlaces, rail = useRef(null), [width, setWidth] = useState(120);
  useLayoutEffect(() => {
    const element = rail.current;
    const measure = () => setWidth(element.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const segmented = capacity * 5 + (capacity - 1) * 2 <= width;
  return <span className={styles.occupancy}>
    <span className={styles.count} aria-hidden="true">{occupied}/{capacity}</span>
    <span ref={rail} className={styles.rail} role="progressbar" aria-label={`Ocupación: ${occupied} de ${capacity} plazas`} aria-valuemin={0} aria-valuemax={capacity} aria-valuenow={occupied}>
      {segmented ? <span className={styles.segments} aria-hidden="true">{Array.from({ length: capacity }, (_, i) => <span key={i} className={i < occupied ? styles.occupied : styles.available} />)}</span>
        : <span className={styles.progress} aria-hidden="true" style={{ width: `${occupied / capacity * 100}%` }} />}
    </span>
  </span>;
}
