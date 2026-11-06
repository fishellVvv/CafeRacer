import ApiHealthStatus from "../diagnostics/ApiHealthStatus.jsx";
import { Link } from "react-router";
import styles from "../../styles/TechnicalPage.module.css";

export default function HomePage() {
  return (
    <main className={styles.page}>
      <title>CafeRacer</title>
      <div className={styles.panel}>
        <h1 className={styles.heading}>CafeRacer</h1>
        <ApiHealthStatus />
        <Link className={styles.actionLink} to="/establecimientos">Ver establecimientos</Link>
      </div>
    </main>
  );
}
