import { Link } from "react-router";
import EstablishmentServices from "./EstablishmentServices/EstablishmentServices.jsx";
import heading from "../../../../../styles/sectionHeading.module.css";
import styles from "./EstablishmentDetail.module.css";
import EstablishmentAbout from "./EstablishmentAbout/EstablishmentAbout.jsx";

export default function EstablishmentDetail({ establishment: venue, feedback }) {
  const hasContact = venue.contactPhone !== null || venue.contactEmail !== null;
  const mapQuery = new URLSearchParams({ api: "1", query: `${venue.latitude},${venue.longitude}` });
  const nextSteps = [
    {
      title: "La vida en CafeRacer",
      description: "Conoce los eventos y las salidas de la franquicia",
      label: "Ver agenda",
      to: "/agenda",
    },
    {
      title: "Aparcamiento para motos",
      description: "Consulta el servicio de aparcamiento desde tu cuenta",
      label: "Consultar aparcamiento",
      to: `/aparcamiento?establecimiento=${venue.id}`,
    },
  ];

  return (
    <>
      {feedback && <div className={styles.feedback}>{feedback}</div>}
      <EstablishmentAbout establishment={venue} />
      <section aria-labelledby="servicios-local">
        <div className={`${styles.container} ${styles.section}`}>
          <div className={heading.sectionHeader}>
            <p className={heading.linedEyebrow}>Servicios del local</p>
            <h2 className={heading.sectionTitle} id="servicios-local">Qué encontrarás</h2>
          </div>
          <EstablishmentServices services={venue.services} />
        </div>
      </section>
      <section className={`${styles.container} ${styles.section}`} aria-labelledby="visita-local">
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>Información práctica</p>
          <h2 className={heading.sectionTitle} id="visita-local">Planea tu visita</h2>
        </div>
        <div className={styles.practical}>
          <div>
            <h3 className={styles.practicalTitle}>Ubicación</h3>
            <address className={`${styles.address} ${styles.prose}`}>{venue.address}</address>
            <a className={styles.mapLink} href={`https://www.google.com/maps/search/?${mapQuery}`}
              target="_blank" rel="noopener noreferrer" aria-label="Ver en mapa (se abre en una pestaña nueva)">
              VER EN MAPA
            </a>
          </div>
          {venue.openingHours !== null && <div>
            <h3 className={styles.practicalTitle}>Horario</h3>
            <p className={styles.prose}>{venue.openingHours}</p>
          </div>}
          {hasContact && <div>
            <h3 className={styles.practicalTitle}>Contacto</h3>
            <dl className={styles.contact}>
              {venue.contactPhone !== null && <div>
                <dt>Teléfono:</dt>
                <dd><a className={styles.link} href={`tel:${venue.contactPhone.replace(/[\s().-]/gu, "")}`}>{venue.contactPhone}</a></dd>
              </div>}
              {venue.contactEmail !== null && <div>
                <dt>Mail:</dt>
                <dd><a className={styles.link} href={`mailto:${venue.contactEmail}`}>{venue.contactEmail}</a></dd>
              </div>}
            </dl>
          </div>}
        </div>
        {venue.operationalNotices !== null && <aside className={styles.notices} aria-labelledby="avisos-local">
          <h3 className={styles.blockTitle} id="avisos-local">Avisos del local</h3>
          <p className={styles.prose}>{venue.operationalNotices}</p>
        </aside>}
      </section>
      <section className={`${styles.container} ${styles.lastSection}`} aria-labelledby="sigue-la-ruta">
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>Descubre más</p>
          <h2 className={heading.sectionTitle} id="sigue-la-ruta">Sigue la ruta</h2>
        </div>
        <div className={styles.nextSteps}>
          {nextSteps.map(({ title, description, label, to }) => (
            <article key={to} className={styles.nextStep}>
              <h3 className={styles.nextStepTitle}>{title}</h3>
              <p>{description}</p>
              <Link className={styles.nextStepLink} to={to}>{label}</Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
