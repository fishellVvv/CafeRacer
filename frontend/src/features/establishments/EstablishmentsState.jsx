import { Link } from "react-router";
import cardStyles from "./EstablishmentCard.module.css";
import styles from "./EstablishmentsState.module.css";

export function EstablishmentsLoading() {
  return (
    <div className={cardStyles.card} aria-hidden="true">
      <div className={cardStyles.imagePlaceholder} />
      <div className={cardStyles.information}>
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
      </div>
    </div>
  );
}

export function EstablishmentsEmpty() {
  return (
    <div className={styles.empty}>
      <h3 className={styles.emptyTitle}>Todavía no hay establecimientos disponibles</h3>
      <p>Cuando haya establecimientos activos, podrás consultarlos aquí.</p>
      <Link className={styles.returnLink} to="/">Volver al inicio</Link>
    </div>
  );
}

export function EstablishmentsError({ onRetry, retrying, hasPreviousData }) {
  return (
    <div className={styles.error}>
      <div role="alert" className={styles.message}>
        <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" />
        </svg>
        <div>
          <h3 className={styles.errorTitle}>No se ha podido cargar el listado</h3>
          <p>{hasPreviousData
            ? "No se ha podido actualizar. El listado anterior puede haber cambiado."
            : "No hemos podido obtener los establecimientos. Puedes volver a intentarlo."}</p>
        </div>
      </div>
      <button className={styles.retry} type="button" disabled={retrying} onClick={onRetry}>
        {retrying ? "Reintentando…" : "Reintentar"}
      </button>
    </div>
  );
}
