import EstablishmentServices from "./EstablishmentServices/EstablishmentServices.jsx";
import { Link } from "react-router";
import styles from "./EstablishmentDetail.module.css";
import PublicEstablishmentImages from "../../../PublicEstablishmentImages/PublicEstablishmentImages.jsx";

export default function EstablishmentDetail({ establishment: venue, feedback }) {
  const hasContact = venue.contactPhone !== null || venue.contactEmail !== null;
  return (
    <>
      <header className={styles.hero}>
        <div className={styles.container}>
          <h1 className={styles.pageTitle}>{venue.tradeName}</h1>
          <p className={styles.lead}>{venue.address}</p>
          <p><Link to={`/aparcamiento?establecimiento=${venue.id}`}>Consultar aparcamiento</Link></p>
        </div>
      </header>
      {feedback && <div className={styles.feedback}>{feedback}</div>}
      <section className={`${styles.container} ${styles.section} ${venue.description !== null ? styles.about : ""}`}
        aria-label={venue.description === null ? "Imágenes del establecimiento" : undefined} aria-labelledby={venue.description !== null ? "sobre-local" : undefined}>
        {venue.description !== null && <div>
          <p className={styles.eyebrow}>El local</p>
          <h2 className={styles.sectionTitle} id="sobre-local">Sobre el establecimiento</h2>
          <p className={styles.prose}>{venue.description}</p>
        </div>}
        <PublicEstablishmentImages establishment={venue} />
      </section>
      <section className={styles.services} aria-labelledby="servicios-local">
        <div className={`${styles.container} ${styles.section}`}>
          <p className={styles.eyebrow}>Servicios del local</p>
          <h2 className={styles.sectionTitle} id="servicios-local">Qué encontrarás</h2>
          <EstablishmentServices services={venue.services} />
        </div>
      </section>
      <section className={`${styles.container} ${styles.section}`} aria-labelledby="visita-local">
        <p className={styles.eyebrow}>Información práctica</p>
        <h2 className={styles.sectionTitle} id="visita-local">Planea tu visita</h2>
        <div className={styles.practical}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Ubicación</h3>
            <address className={styles.address}>{venue.address}</address>
            <p className={styles.coordinates}>Coordenadas: {venue.latitude}, {venue.longitude}</p>
          </div>
          {venue.openingHours !== null && <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Horario</h3>
            <p className={styles.prose}>{venue.openingHours}</p>
          </div>}
          {hasContact && <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Contacto</h3>
            <dl className={styles.contact}>
              {venue.contactPhone !== null && <div><dt>Teléfono</dt><dd>{venue.contactPhone}</dd></div>}
              {venue.contactEmail !== null && <div><dt>Correo electrónico</dt><dd>{venue.contactEmail}</dd></div>}
            </dl>
          </div>}
        </div>
        {venue.operationalNotices !== null && <aside className={styles.notices} aria-labelledby="avisos-local">
          <h3 className={styles.panelTitle} id="avisos-local">Avisos del establecimiento</h3>
          <p className={styles.prose}>{venue.operationalNotices}</p>
        </aside>}
      </section>
    </>
  );
}
