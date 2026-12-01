import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "../../auth/session.js";
import { operationalOptions } from "../operational.js";
import EstablishmentSelector from "../EstablishmentDashboardPage/EstablishmentSelector.jsx";
import styles from "./ManagementSelector.module.css";

export default function ManagementSelector({ actor, id, section, onAccessError }) {
  const client = useQueryClient(), [opener, setOpener] = useState(null);
  const query = useQuery(operationalOptions(actor.id, id)), source = client.getQueryData(sessionKey);
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, onAccessError, source]);
  const label = query.isPending ? "Cargando establecimiento…" : query.isError ? "Establecimiento no disponible" : query.data.tradeName;
  return <>
    <div className={styles.context}>
      {actor.administrativeRole === "general_administrator" ? <button className={styles.toggle} type="button" aria-haspopup="dialog" aria-expanded={!!opener} onClick={event => setOpener(event.currentTarget)}><span>{label}</span><span className={styles.chevron} aria-hidden="true" /></button> : <span className={styles.name}>{label}</span>}
      {query.isError && ![401, 403].includes(query.error.status) && <button className={styles.retry} type="button" aria-label="Reintentar nombre del establecimiento" onClick={() => query.refetch()}>Reintentar</button>}
    </div>
    {opener && <EstablishmentSelector verified opener={opener} onClose={() => setOpener(null)} onSelect={() => setOpener(null)} section={section} />}
  </>;
}
