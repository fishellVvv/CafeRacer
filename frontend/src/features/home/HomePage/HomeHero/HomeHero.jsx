import { Link } from "react-router";
import PhotoHero from "../../../../components/PhotoHero/PhotoHero.jsx";
import shared from "../HomePage.module.css";
import styles from "./HomeHero.module.css";

const image = {
  small: "/images/home/hero-1600.webp",
  medium: "/images/home/hero-2560.webp",
  large: "/images/home/hero-3840.webp",
};

export default function HomeHero() {
  return (
    <PhotoHero
      image={image}
      titleId="home-title"
      title="Ride. Coffee. Repeat."
      titleLang="en"
      introduction="Descubre establecimientos, rutas y actividades para vivir la cultura motera más allá del asfalto."
    >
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
    </PhotoHero>
  );
}
