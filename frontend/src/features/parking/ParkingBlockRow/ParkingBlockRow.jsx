import { useEffect, useState } from "react";
import OccupancyIndicator from "../../../components/OccupancyIndicator/OccupancyIndicator.jsx";
import styles from "./ParkingBlockRow.module.css";

const format = value => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)).replace(",", "");

export default function ParkingBlockRow({ block, onSelect, disabled = false }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const end = Date.parse(block.endsAt);
    if (now >= end) return;
    const delay = Math.max(0, end - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), Math.min(delay, 2147483647));
    return () => clearTimeout(timer);
  }, [block.endsAt, now]);
  const start = format(block.startsAt), end = format(block.endsAt);
  const finished = now >= Date.parse(block.endsAt);
  return <button type="button" className={`${styles.row} ${finished ? styles.finished : ""}`} disabled={disabled} onClick={onSelect} aria-label={`Consultar bloque ${block.id}`}>
    <span><time dateTime={block.startsAt}>{start}</time> – <time dateTime={block.endsAt}>{start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end}</time></span>
    <OccupancyIndicator capacity={block.capacity} availablePlaces={block.availablePlaces} />
    <span>{block.creditCost} créditos</span><span className={styles.identifier}>Bloque {block.id.padStart(3, "0")}{block.cancelled && " · Cancelado"}</span>
  </button>;
}
