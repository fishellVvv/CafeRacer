import { Link } from "react-router";
import PhotoSection from "../../../../components/PhotoSection/PhotoSection.jsx";
import shared from "../HomePage.module.css";
import styles from "./MerchandisingSection.module.css";

import merch1600 from "../../../../assets/images/home/merch-cap-1600.webp";
import merch2560 from "../../../../assets/images/home/merch-cap-2560.webp";
import merch3840 from "../../../../assets/images/home/merch-cap-3840.webp";

const image = { small: merch1600, medium: merch2560, large: merch3840, position: "78% center" };

export default function MerchandisingSection() {
  return (
    <PhotoSection image={image} labelledBy="home-merchandising" className={styles.editorial}
      contentClassName={shared.container} loading="lazy"
    >
      <h2 id="home-merchandising" className={`${styles.heading} ${shared.heading}`}>
        La ruta en la cabeza
      </h2>
      <Link className={`${shared.primary} ${shared.actionWithIcons} ${shared.actionTag}`} to="/merchandising">
        Ver merchandising
      </Link>
    </PhotoSection>
  );
}
