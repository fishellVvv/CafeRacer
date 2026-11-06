import { Link } from "react-router";
import styles from "../styles/TechnicalPage.module.css";

export default function NotFoundPage() {
  return (
    <main className={styles.page}>
      <title>Página no encontrada · CafeRacer</title>
      <div className={styles.panel}>
        <h1 className={styles.heading}>Página no encontrada</h1>
        <p>No existe una página para esta dirección.</p>
        <Link className={styles.actionLink} to="/">Volver al inicio</Link>
      </div>
    </main>
  );
}
