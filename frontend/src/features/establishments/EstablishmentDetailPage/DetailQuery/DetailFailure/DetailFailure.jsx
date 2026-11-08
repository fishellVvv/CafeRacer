import QueryFailure from "../../../QueryFailure/QueryFailure.jsx";
import styles from "../detail-state.module.css";

export default function DetailFailure({ status, hasPreviousData = false, retrying, onRetry }) {
  const terminal = status === 400 || status === 404;
  const title = status === 404 ? "Establecimiento no disponible"
    : status === 400 ? "Dirección de establecimiento no válida" : "No se ha podido cargar la ficha";
  return <QueryFailure heading={hasPreviousData ? "p" : "h1"} title={title}
    className={hasPreviousData ? undefined : styles.screen} retrying={retrying}
    onRetry={terminal ? undefined : onRetry}>
    {terminal ? "Comprueba el enlace o vuelve al listado de establecimientos."
      : hasPreviousData ? "No se ha podido actualizar. La información anterior puede haber cambiado."
        : "No hemos podido obtener la información. Puedes volver a intentarlo."}
  </QueryFailure>;
}
