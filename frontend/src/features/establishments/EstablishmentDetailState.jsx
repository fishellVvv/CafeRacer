import shared from "./EstablishmentsState.module.css";
import styles from "./EstablishmentDetailState.module.css";

export function DetailLoading() {
  return <div className={styles.screen}>
    <h1 className={styles.heading}>Ficha del establecimiento</h1>
    <div className={styles.skeleton} aria-hidden="true">
      <div className={shared.skeletonLine} /><div className={shared.skeletonLine} />
      <div className={styles.placeholder} />
    </div>
  </div>;
}

export function DetailFailure({ status, hasPreviousData = false, retrying, onRetry }) {
  const terminal = status === 400 || status === 404;
  const title = status === 404 ? "Establecimiento no disponible"
    : status === 400 ? "Dirección de establecimiento no válida" : "No se ha podido cargar la ficha";
  const Heading = hasPreviousData ? "p" : "h1";
  return <div className={hasPreviousData ? undefined : styles.screen}>
    <div className={shared.message} role="alert">
      <svg className={shared.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" />
      </svg>
      <div>
        <Heading className={shared.errorTitle}>{title}</Heading>
        <p>{terminal ? "Comprueba el enlace o vuelve al listado de establecimientos."
          : hasPreviousData ? "No se ha podido actualizar. La información anterior puede haber cambiado."
            : "No hemos podido obtener la información. Puedes volver a intentarlo."}</p>
      </div>
    </div>
    {!terminal && <button className={shared.retry} type="button" disabled={retrying} onClick={onRetry}>
      {retrying ? "Reintentando…" : "Reintentar"}
    </button>}
  </div>;
}
