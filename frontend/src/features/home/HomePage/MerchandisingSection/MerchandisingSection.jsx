import { Link } from "react-router";
import shared from "../HomePage.module.css";
import styles from "./MerchandisingSection.module.css";

import merch1600 from "../../../../assets/images/home/merch-cap-1600.webp";
import merch2560 from "../../../../assets/images/home/merch-cap-2560.webp";
import merch3840 from "../../../../assets/images/home/merch-cap-3840.webp";

export default function MerchandisingSection() {
  return (
    <section
      className={`${styles.editorial} ${shared.imageSurface}`}
      aria-labelledby="home-merchandising"
    >
      <picture className={styles.merchPicture}>
        <source
          media="(min-width: 48rem)"
          type="image/webp"
          srcSet={`${merch1600} 1600w, ${merch2560} 2560w, ${merch3840} 3840w`}
          sizes="100vw"
        />
        <img
          className={styles.merchImage}
          alt=""
          src={merch1600}
          loading="lazy"
        />
      </picture>

      <div className={`${shared.container} ${styles.content}`}>
        <h2
          id="home-merchandising"
          className={`${styles.heading} ${shared.heading}`}
        >
          La ruta en la cabeza
        </h2>

        <Link
          className={`${shared.primary} ${shared.actionWithIcons} ${shared.actionTag}`}
          to="/merchandising"
        >
          Ver merchandising
        </Link>
      </div>
    </section>
  );
}
