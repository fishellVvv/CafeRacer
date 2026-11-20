import { Link } from "react-router";
import styles from "./HomePage.module.css";

export default function HomePage() {
  return (
    <div className={styles.home}>
      <title>Inicio · CafeRacer</title>
      <section className={styles.hero} aria-labelledby="home-title">
        <picture className={styles.heroPicture}>
          <source
            media="(min-width: 48rem)"
            type="image/webp"
            srcSet="/images/home/hero-1600.webp 1600w, /images/home/hero-2560.webp 2560w, /images/home/hero-3840.webp 3840w"
            sizes="100vw"
          />
          <img className={styles.heroImage} alt="" fetchPriority="high"
            onError={event => { event.currentTarget.hidden = true; }}
            onLoad={event => { event.currentTarget.hidden = false; }} />
        </picture>
        <div className={styles.container}>
          <h1 id="home-title" className={styles.title} lang="en">
            Ride. Coffee. Repeat.
          </h1>

          <p className={styles.introduction}>
            Descubre establecimientos, rutas y actividades para vivir la cultura
            motera más allá del asfalto.
          </p>

          <div className={styles.actions}>
            <Link className={styles.primary} to="/rutas">
              Explorar rutas
            </Link>
            <Link className={styles.secondary} to="/agenda">
              Nuestros eventos
            </Link>
          </div>

          <p className={styles.signature}>Buenas motos · Mejores historias</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="home-explore">
        <div className={styles.container}>
          <p className={styles.eyebrow}>El punto de partida</p>
          <h2 id="home-explore" className={styles.heading}>
            Tu próxima parada empieza aquí
          </h2>
          <div className={styles.grid}>
            <article
              className={styles.card}
              aria-labelledby="home-establishments"
            >
              <span className={styles.number} aria-hidden="true">
                01
              </span>
              <h3 id="home-establishments" className={styles.cardTitle}>
                Establecimientos
              </h3>
              <p>
                Conoce nuestros locales y consulta su ubicación, horarios y
                servicios antes de acercarte.
              </p>
              <Link className={styles.textLink} to="/establecimientos">
                Ver establecimientos
              </Link>
            </article>
            <article className={styles.card} aria-labelledby="home-routes">
              <span className={styles.number} aria-hidden="true">
                02
              </span>
              <h3 id="home-routes" className={styles.cardTitle}>
                Rutas
              </h3>
              <p>
                El camino también forma parte de la experiencia. Un espacio para
                descubrir recorridos sobre dos ruedas.
              </p>
              <Link className={styles.textLink} to="/rutas">
                Ver rutas
              </Link>
            </article>
            <article className={styles.card} aria-labelledby="home-agenda">
              <span className={styles.number} aria-hidden="true">
                03
              </span>
              <h3 id="home-agenda" className={styles.cardTitle}>
                Agenda
              </h3>
              <p>
                Eventos y salidas organizadas desde nuestros establecimientos
                para compartir la afición por las motos.
              </p>
              <Link className={styles.textLink} to="/agenda">
                Ver agenda
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section
        className={styles.editorial}
        aria-labelledby="home-merchandising"
      >
        <div className={`${styles.container} ${styles.editorialContent}`}>
          <div>
            <p className={styles.eyebrow}>Identidad CafeRacer</p>
            <h2 id="home-merchandising" className={styles.heading}>
              La cultura motera también se lleva
            </h2>
          </div>
          <div className={styles.copy}>
            <h3 className={styles.cardTitle}>Merchandising</h3>
            <p>
              Un catálogo de artículos de la franquicia para acompañar esta
              forma de vivir la carretera.
            </p>
            <Link className={styles.textLink} to="/merchandising">
              Ver merchandising
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="home-parking">
        <div className={styles.container}>
          <p className={styles.eyebrow}>Servicios CafeRacer</p>
          <h2 id="home-parking" className={styles.heading}>
            Tu moto también tiene su sitio
          </h2>
          <ol
            className={`${styles.grid} ${styles.steps}`}
            role="list"
            aria-label="Cómo reservar aparcamiento"
          >
            <li className={styles.card}>
              <span className={styles.number} aria-hidden="true">
                01
              </span>
              <h3 className={styles.cardTitle}>Elige tu local</h3>
              <p>Selecciona un establecimiento y la fecha de tu visita.</p>
            </li>
            <li className={styles.card}>
              <span className={styles.number} aria-hidden="true">
                02
              </span>
              <h3 className={styles.cardTitle}>Consulta las plazas</h3>
              <p>
                Inicia sesión para consultar franjas, disponibilidad y coste en
                créditos.
              </p>
            </li>
            <li className={styles.card}>
              <span className={styles.number} aria-hidden="true">
                03
              </span>
              <h3 className={styles.cardTitle}>Revisa y confirma</h3>
              <p>
                Revisa las condiciones y confirma una plaza. Verás el resultado
                de la reserva en aparcamiento.
              </p>
            </li>
          </ol>
          <Link className={styles.primary} to="/aparcamiento">
            Consultar disponibilidad de aparcamiento
          </Link>
          <p className={styles.note}>
            Requiere una cuenta activa. No necesitas membresía; la confirmación
            está sujeta a disponibilidad y saldo suficiente cuando exista un
            coste.
          </p>
        </div>
      </section>
    </div>
  );
}
