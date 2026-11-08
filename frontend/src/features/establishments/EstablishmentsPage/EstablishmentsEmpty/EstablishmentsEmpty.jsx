import { Link } from "react-router";
import styles from "./EstablishmentsEmpty.module.css";

export default function EstablishmentsEmpty() {
  return (
    <div className={styles.empty}>
      <h3 className={styles.emptyTitle}>Todavía no hay establecimientos disponibles</h3>
      <p>Cuando haya establecimientos activos, podrás consultarlos aquí.</p>
      <Link className={styles.returnLink} to="/">Volver al inicio</Link>
    </div>
  );
}
