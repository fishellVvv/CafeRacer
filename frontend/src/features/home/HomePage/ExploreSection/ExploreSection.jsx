import { Link } from "react-router";
import shared from "../HomePage.module.css";
import styles from "./ExploreSection.module.css";

export default function ExploreSection() {
  return (
    <section
      className={`${shared.section} ${styles.exploreSection}`}
      aria-label="Explora CafeRacer"
    >
      <div className={shared.container}>
        <div className={styles.exploreGrid}>
          <article
            className={`${styles.exploreCard} ${styles.exploreEstablishments}`}
            aria-labelledby="home-establishments"
          >
            <div className={styles.exploreCardTop}>
              <span
                className={`${styles.exploreIcon} ${styles.iconCoffee}`}
                aria-hidden="true"
              />
              <span className={shared.number} aria-hidden="true">
                01
              </span>
            </div>
            <h2 id="home-establishments" className={shared.cardTitle}>
              Establecimientos
            </h2>
            <p>
              Conoce nuestros locales y consulta su ubicación, horarios y
              servicios.
            </p>
            <Link className={styles.exploreLink} to="/establecimientos">
              Explorar establecimientos
            </Link>
          </article>
          <article
            className={`${styles.exploreCard} ${styles.exploreRoutes}`}
            aria-labelledby="home-routes"
          >
            <div className={styles.exploreCardTop}>
              <span
                className={`${styles.exploreIcon} ${styles.iconRoute}`}
                aria-hidden="true"
              />
              <span className={shared.number} aria-hidden="true">
                02
              </span>
            </div>
            <h2 id="home-routes" className={shared.cardTitle}>
              Rutas
            </h2>
            <p>
              Explora rutas publicadas y descubre paisajes para disfrutar sobre
              dos ruedas.
            </p>
            <Link className={styles.exploreLink} to="/rutas">
              Explorar rutas
            </Link>
          </article>
          <article
            className={`${styles.exploreCard} ${styles.exploreAgenda}`}
            aria-labelledby="home-agenda"
          >
            <div className={styles.exploreCardTop}>
              <span
                className={`${styles.exploreIcon} ${styles.iconCalendar}`}
                aria-hidden="true"
              />
              <span className={shared.number} aria-hidden="true">
                03
              </span>
            </div>
            <h2 id="home-agenda" className={shared.cardTitle}>
              Agenda
            </h2>
            <p>
              Eventos, conciertos y salidas organizadas en nuestros
              establecimientos.
            </p>
            <Link className={styles.exploreLink} to="/agenda">
              Ver agenda
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
