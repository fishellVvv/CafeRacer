import { formatParkingTime } from "../dates.js";
import { useState } from "react";
import shared from "../../workspace.module.css";
import styles from "../parking.module.css";

export default function ParkingBlock({ block }) {
  const [observedAt] = useState(Date.now);
  const status = block.cancelled ? "Cancelado" : observedAt >= Date.parse(block.endsAt) ? "Finalizado"
    : observedAt >= Date.parse(block.startsAt) ? "En curso" : block.availablePlaces === 0 ? "Completo"
      : block.acceptingReservations ? "Plazas disponibles" : "No admite nuevas reservas";
  return <div className={styles.block}>
    <h3 className={styles.interval}><time dateTime={block.startsAt}>{formatParkingTime(block.startsAt)}</time>
      <span aria-hidden="true"> — </span><span className={styles.srOnly}> hasta </span>
      <time dateTime={block.endsAt}>{formatParkingTime(block.endsAt)}</time></h3>
    <p className={styles.state}>{status}</p>
    <dl className={`${shared.details} ${styles.facts}`}>
      <div><dt>Capacidad</dt><dd>{block.capacity} {block.capacity === 1 ? "plaza" : "plazas"}</dd></div>
      <div><dt>Plazas disponibles</dt><dd>{block.availablePlaces} {block.availablePlaces === 1 ? "plaza" : "plazas"}</dd></div>
      <div><dt>Coste</dt><dd>{block.creditCost} créditos</dd></div>
    </dl>
  </div>;
}
