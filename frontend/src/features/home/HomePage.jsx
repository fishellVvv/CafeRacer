import ApiHealthStatus from "../diagnostics/ApiHealthStatus.jsx";
import styles from "../../styles/TechnicalPage.module.css";

export default function HomePage() {
  return (
    <main className={styles.page}>
      <title>CafeRacer</title>
      <div className={styles.panel}>
        <h1 className={styles.heading}>CafeRacer</h1>
        <ApiHealthStatus />
      </div>
    </main>
  );
}
