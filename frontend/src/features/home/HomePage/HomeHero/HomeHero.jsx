import { Link } from "react-router";
import shared from "../HomePage.module.css";
import styles from "./HomeHero.module.css";

export default function HomeHero() {
  return (
    <section
      className={`${styles.hero} ${shared.imageSurface}`}
      aria-labelledby="home-title"
    >
      <picture className={styles.heroPicture}>
        <source
          media="(min-width: 48rem)"
          type="image/webp"
          srcSet="/images/home/hero-1600.webp 1600w, /images/home/hero-2560.webp 2560w, /images/home/hero-3840.webp 3840w"
          sizes="100vw"
        />
        <img
          className={styles.heroImage}
          alt=""
          src="/images/home/hero-1600.webp"
          fetchPriority="high"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          onLoad={(event) => {
            event.currentTarget.hidden = false;
          }}
        />
      </picture>
      <div className={`${styles.container} ${shared.container}`}>
        <h1
          id="home-title"
          className={`${styles.title} ${shared.title}`}
          lang="en"
        >
          Ride. Coffee. Repeat.
        </h1>

        <p className={styles.introduction}>
          Descubre establecimientos, rutas y actividades para vivir la cultura
          motera más allá del asfalto.
        </p>

        <div className={styles.actions}>
          <Link
            className={`${shared.primary} ${shared.actionWithIcons} ${shared.actionMap}`}
            to="/rutas"
          >
            Explorar rutas
          </Link>
          <Link className={shared.secondary} to="/agenda">
            Nuestros eventos
          </Link>
        </div>

        <p className={styles.signature}>Buenas motos · Mejores historias</p>
      </div>
    </section>
  );
}
