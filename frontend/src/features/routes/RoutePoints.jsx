import { Link } from "react-router";
import styles from "./routes.module.css";

const roles = { departure: "Salida", intermediate: "Punto intermedio", arrival: "Llegada" };

export default function RoutePoints({ points }) {
  return points.length === 0 ? <p>No hay puntos disponibles.</p> :
    <ol className={styles.points}>
      {points.map(point => <li key={point.id} className={styles.point}>
        <h3>{roles[point.role]}{point.name ? ` · ${point.name}` : ""}</h3>
        <p>Coordenadas: {point.latitude}, {point.longitude}</p>
        {point.establishmentId && <Link className={styles.link} to={`/establecimientos/${point.establishmentId}`}>Ver establecimiento</Link>}
      </li>)}
    </ol>;
}
