import QueryFailure from "../../QueryFailure/QueryFailure.jsx";
import styles from "./EstablishmentsError.module.css";

export default function EstablishmentsError({ onRetry, retrying, hasPreviousData }) {
  return <QueryFailure heading="h3" title="No se ha podido cargar el listado"
    className={styles.error} onRetry={onRetry} retrying={retrying}>
    {hasPreviousData ? "No se ha podido actualizar. El listado anterior puede haber cambiado."
      : "No hemos podido obtener los establecimientos. Puedes volver a intentarlo."}
  </QueryFailure>;
}
