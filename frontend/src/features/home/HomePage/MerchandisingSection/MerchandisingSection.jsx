import { Link } from "react-router";
import shared from "../HomePage.module.css";
import styles from "./MerchandisingSection.module.css";

export default function MerchandisingSection() {
  return (
    <section
      className={`${styles.editorial} ${shared.imageSurface}`}
      aria-labelledby="home-merchandising"
    >
      <div className={`${shared.container} ${styles.editorialContent}`}>
        <div>
          <p className={shared.eyebrow}>Identidad CafeRacer</p>
          <h2 id="home-merchandising" className={`${styles.heading} ${shared.heading}`}>
            La cultura motera también se lleva
          </h2>
        </div>
        <div className={`${styles.copy} ${shared.copy}`}>
          <h3 className={shared.cardTitle}>Merchandising</h3>
          <p>
            Un catálogo de artículos de la franquicia para acompañar esta
            forma de vivir la carretera.
          </p>
          <Link className={shared.textLink} to="/merchandising">
            Ver merchandising
          </Link>
        </div>
      </div>
    </section>
  );
}
