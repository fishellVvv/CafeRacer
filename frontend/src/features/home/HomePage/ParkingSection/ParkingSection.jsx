import { Link } from "react-router";
import heading from "../../../../styles/sectionHeading.module.css";
import shared from "../HomePage.module.css";
import styles from "./ParkingSection.module.css";

export default function ParkingSection() {
  return (
    <section className={shared.section} aria-labelledby="home-parking">
      <div className={shared.container}>
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>Servicios CafeRacer</p>
          <h2 id="home-parking" className={heading.sectionTitle}>
            Tu moto también tiene su sitio
          </h2>
        </div>
        <ol
          className={`${styles.grid} ${styles.steps}`}
          role="list"
          aria-label="Cómo reservar aparcamiento"
        >
          <li className={`${styles.card} ${shared.card}`}>
            <div className={styles.cardHeading}>
              <span className={shared.number} aria-hidden="true">
                01
              </span>
              <h3 className={shared.cardTitle}>Elige tu local</h3>
            </div>
            <p>Selecciona un establecimiento que ofrezca aparcamiento.</p>
          </li>
          <li className={`${styles.card} ${shared.card}`}>
            <div className={styles.cardHeading}>
              <span className={shared.number} aria-hidden="true">
                02
              </span>
              <h3 className={shared.cardTitle}>Consulta plazas</h3>
            </div>
            <p>Inicia sesión y comprueba la disponibilidad.</p>
          </li>
          <li className={`${styles.card} ${shared.card}`}>
            <div className={styles.cardHeading}>
              <span className={shared.number} aria-hidden="true">
                03
              </span>
              <h3 className={shared.cardTitle}>Reserva tu sitio</h3>
            </div>
            <p>Reserva tu plaza y consúltala desde tu cuenta.</p>
          </li>
        </ol>
        <Link
          className={`${shared.primary} ${shared.actionWithIcons} ${shared.actionMoto}`}
          to="/aparcamiento"
        >
          Consultar aparcamiento
        </Link>
      </div>
    </section>
  );
}
