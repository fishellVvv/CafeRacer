import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import AccountDialog from "../../account/AccountDialog.jsx";
import { useSession } from "../../auth/useSession.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../../auth/session.js";
import { adminEstablishmentsOptions } from "../../establishments/administration.js";
import styles from "../../workspace.module.css";
import selector from "./EstablishmentSelector.module.css";

export default function EstablishmentSelector({ opener, onClose, verified = false, section = "", onSelect }) {
  const client = useQueryClient(), session = useSession({ enabled: false }), openerRef = useRef(opener);
  const [verification, setVerification] = useState(() => verified ? { state: "ready", session: client.getQueryData(sessionKey) } : { state: "pending" });
  useEffect(() => {
    if (verified) return;
    const controller = new AbortController();
    refreshSession(client, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setVerification({ state: "ready", session: result });
    }, () => { if (!controller.signal.aborted) setVerification({ state: "error" }); });
    return () => controller.abort();
  }, [client, verified]);
  const authorized = verification.state === "ready" && verification.session?.authenticated && session.authenticated && !session.isFetching &&
    ["id", "administrativeRole", "managedEstablishmentId"].every(field => verification.session.user[field] === session.data.user[field]) &&
    session.data.user.administrativeRole === "general_administrator";
  const query = useQuery({ ...adminEstablishmentsOptions(verification.session?.user?.id), enabled: authorized });
  const source = session.data;
  useEffect(() => {
    if (!authorized || ![401, 403].includes(query.error?.status)) return;
    void replaceSession(client, query.error.status === 401 ? anonymousSession : null, { expected: source });
  }, [authorized, client, query.error, source]);
  return <AccountDialog title="Selecciona un establecimiento" titleId="establishment-selector-title" eyebrow="Gestión de establecimientos" opener={openerRef} onClose={onClose}>
    {verification.state === "pending" || session.isFetching ? <p role="status">Comprobando el acceso…</p>
      : !authorized ? <p role="alert">No se ha podido confirmar el acceso de administrador general.</p>
        : query.isPending || query.isFetching ? <p role="status">Cargando establecimientos…</p>
          : query.isError ? <><p role="alert">No se han podido consultar los establecimientos.</p><button className={styles.secondary} onClick={() => query.refetch()}>Reintentar</button></>
            : !query.data.items.length ? <p>No hay establecimientos.</p> : <ul className={selector.list}>{query.data.items.map(item => <li key={item.id}><Link className={selector.row} to={`/gestion/establecimientos/${item.id}${section}`} onClick={onSelect} aria-label={`${item.tradeName} · ${item.active ? "Activo" : "Inactivo"}`}><span>{item.tradeName}</span><span className={selector.status}>{item.active ? "Activo" : "Inactivo"}</span></Link></li>)}</ul>}
  </AccountDialog>;
}
