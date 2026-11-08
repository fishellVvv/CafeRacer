import { Link } from "react-router";
import layout from "../EstablishmentCardLayout.module.css";
import styles from "./EstablishmentCard.module.css";

export default function EstablishmentCard({ establishment, position }) {
  return (
    <li className={layout.card}>
      <div className={`${layout.imagePlaceholder} ${styles.imagePlaceholder}`} aria-hidden="true">Sin imagen</div>
      <article className={layout.information}>
        <span className={styles.position} aria-hidden="true">{String(position).padStart(2, "0")}</span>
        <h3 className={styles.title}>{establishment.tradeName}</h3>
        <p className={styles.address}>{establishment.address}</p>
        <Link className={styles.link} to={`/establecimientos/${establishment.id}`}>
          Ver establecimiento<span className={styles.linkContext}>: {establishment.tradeName}</span>
          <span aria-hidden="true"> →</span>
        </Link>
      </article>
    </li>
  );
}
