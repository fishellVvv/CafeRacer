import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useParams } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { isIdentifier, loginPath } from "../../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../../auth/session.js";
import PromotionalCreditsPanel from "./PromotionalCreditsPanel/PromotionalCreditsPanel.jsx";
import EstablishmentNavigation from "../EstablishmentNavigation/EstablishmentNavigation.jsx";
import shared from "../../workspace.module.css";
import styles from "./PromotionalCreditsPage.module.css";

export default function PromotionalCreditsPage() {
  const { establecimientoId } = useParams(), location = useLocation(), client = useQueryClient();
  const session = useSession({ enabled: false }), [verification, setVerification] = useState({ state: "pending" });
  const busy = useRef(false), controller = useRef(null), heading = useRef(null);
  useEffect(() => {
    const request = new AbortController(); controller.current = request; busy.current = true;
    refreshSession(client, { signal: request.signal }).then(() => {
      if (!request.signal.aborted) setVerification({ state: "ready", session: client.getQueryData(sessionKey), entry: location.key });
    }, () => { if (!request.signal.aborted) setVerification({ state: "error", entry: location.key }); })
      .finally(() => { if (!request.signal.aborted) busy.current = false; });
    return () => request.abort();
  }, [client, location.key]);
  useEffect(() => { if (verification.state !== "pending") heading.current?.focus(); }, [verification]);
  useEffect(() => () => controller.current?.abort(), []);

  const accessError = useCallback(async (status, source) => {
    if (status === 401) await replaceSession(client, anonymousSession, { expected: source });
    if (status === 403) {
      setVerification({ state: "denied", entry: location.key });
      await replaceSession(client, null, { expected: source });
    }
  }, [client, location.key]);
  async function check() {
    if (busy.current) return;
    busy.current = true; setVerification({ state: "pending", entry: location.key });
    const request = new AbortController(); controller.current = request;
    try {
      await refreshSession(client, { signal: request.signal });
      if (!request.signal.aborted) setVerification({ state: "ready", session: client.getQueryData(sessionKey), entry: location.key });
    } catch { if (!request.signal.aborted) setVerification({ state: "error", entry: location.key }); }
    finally { if (!request.signal.aborted) busy.current = false; }
  }
  const entered = verification.entry === location.key;
  if (entered && verification.state === "ready" && session.known && !session.authenticated) return <Navigate to={loginPath(location.pathname)} replace />;
  const pending = !entered || verification.state === "pending" || session.isFetching;
  const verified = entered && verification.state === "ready" && session.authenticated && verification.session === session.data;
  const allowed = verified && isIdentifier(establecimientoId) && (session.data.user.administrativeRole === "general_administrator" ||
    (session.data.user.administrativeRole === "establishment_manager" && session.data.user.managedEstablishmentId === establecimientoId));
  return <section className={styles.page} aria-labelledby="promotional-title">
    <p className={styles.eyebrow}>Gestión de establecimiento</p>
    <h1 ref={heading} tabIndex={-1} id="promotional-title" className={styles.title}>Créditos promocionales</h1>
    {pending ? <p role="status">Comprobando la sesión y el establecimiento asignado…</p>
      : allowed ? <div className={shared.workspace}>
        <EstablishmentNavigation establishmentId={establecimientoId} activeSection="credits" />
        <div className={shared.content}><p className={styles.context}>Establecimiento: {establecimientoId}</p>
          <PromotionalCreditsPanel key={`${session.data.user.id}:${establecimientoId}`} actor={session.data.user} establishmentId={establecimientoId} onAccessError={accessError} />
        </div>
      </div>
        : <><p role="alert" className={styles.error}>{verification.state === "denied" || verified
          ? "Acceso denegado. Se requiere el gestor asignado o el permiso de consulta administrativa."
          : "No se ha podido confirmar el acceso. Comprueba la sesión antes de continuar."}</p>
        <button type="button" className={styles.button} onClick={check}>Comprobar sesión</button></>}
  </section>;
}
