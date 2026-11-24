import { Link } from "react-router";
import badge from "../../../../styles/statusBadge.module.css";
import PublicEstablishmentImages from "../../PublicEstablishmentImages/PublicEstablishmentImages.jsx";
import layout from "../EstablishmentCardLayout.module.css";
import styles from "./EstablishmentCard.module.css";

const detailLabel = "Ver establecimiento";

export default function EstablishmentCard({ establishment }) {
  return (
    <li className={layout.card}>
      <PublicEstablishmentImages establishment={establishment} preview className={layout.media} />
      <article className={layout.information}>
        <h3 className={styles.title}>{establishment.tradeName}</h3>
        {establishment.description !== null && (
          <p className={styles.description}>{establishment.description}</p>
        )}
        {establishment.services.length > 0 && (
          <ul className={styles.services} role="list" aria-label="Servicios del establecimiento">
            {establishment.services.map(service => (
              <li key={service.id} className={service.available ? badge.badge : badge.warning}>
                {service.type.name}{!service.available && " · No disponible"}
              </li>
            ))}
          </ul>
        )}
        <Link
          className={styles.link}
          to={`/establecimientos/${establishment.id}`}
          aria-label={`${detailLabel}: ${establishment.tradeName}`}
        >
          {detailLabel}
        </Link>
      </article>
    </li>
  );
}
