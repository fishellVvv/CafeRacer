import { Link } from "react-router";
import shared from "../HomePage.module.css";
import styles from "./ParkingSection.module.css";

export default function ParkingSection() {
  return (
    <section className={shared.section} aria-labelledby="home-parking">
      <div className={shared.container}>
        <p className={shared.eyebrow}>Servicios CafeRacer</p>
        <h2 id="home-parking" className={shared.heading}>
          Tu moto también tiene su sitio
        </h2>
        <ol
          className={`${styles.grid} ${styles.steps}`}
          role="list"
          aria-label="Cómo reservar aparcamiento"
        >
          <li className={`${styles.card} ${shared.card}`}>
            <span className={shared.number} aria-hidden="true">
              01
            </span>
            <h3 className={shared.cardTitle}>Elige tu local</h3>
            <p>Selecciona un establecimiento y la fecha de tu visita.</p>
          </li>
          <li className={`${styles.card} ${shared.card}`}>
            <span className={shared.number} aria-hidden="true">
              02
            </span>
            <h3 className={shared.cardTitle}>Consulta las plazas</h3>
            <p>
              Inicia sesión para consultar franjas, disponibilidad y coste en
              créditos.
            </p>
          </li>
          <li className={`${styles.card} ${shared.card}`}>
            <span className={shared.number} aria-hidden="true">
              03
            </span>
            <h3 className={shared.cardTitle}>Revisa y confirma</h3>
            <p>
              Revisa las condiciones y confirma una plaza. Verás el resultado
              de la reserva en aparcamiento.
            </p>
          </li>
        </ol>
        <Link className={shared.primary} to="/aparcamiento">
          Consultar disponibilidad de aparcamiento
        </Link>
        <p className={styles.note}>
          Requiere una cuenta activa. No necesitas membresía; la confirmación
          está sujeta a disponibilidad y saldo suficiente cuando exista un
          coste.
        </p>
      </div>
    </section>
  );
}
