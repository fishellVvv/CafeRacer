import heading from "../../styles/sectionHeading.module.css";
import styles from "./RouteDetailPage.module.css";

const roles = { departure: "Salida", intermediate: "Paso", arrival: "Llegada" };

export default function RouteItinerary({ points, pointClassName = "" }) {
  return points.length ? <ol className={styles.points}>{points.map((point, index) =>
    <li className={`${styles.point} ${pointClassName}`} key={point.id}><span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      <span className={`${heading.linedEyebrow} ${styles.pointRole}`}>{roles[point.role]}</span>
      <div className={styles.pointContent}>
        {point.name && <h3 className={styles.pointName}>{point.name}</h3>}
      </div>
      <span className={styles.coordinates}>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</span>
    </li>)}</ol> : <p>No hay puntos disponibles.</p>;
}
