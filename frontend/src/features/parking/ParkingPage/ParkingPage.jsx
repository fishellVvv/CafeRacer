import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { loginPath, isIdentifier } from "../../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../../auth/session.js";
import { preselectedEstablishment } from "../parking.js";
import PhotoHero from "../../../components/PhotoHero/PhotoHero.jsx";
import styles from "../../workspace.module.css";
import { ManagementContext } from "../../management/EstablishmentNavigation/ManagementContext.js";

export default function ParkingPage(props) {
  const management = useContext(ManagementContext);
  if (management && props.establishmentId === management.establishmentId) return props.children(management.actor, management.accessError);
  return <StandaloneParkingPage {...props} />;
}

function StandaloneParkingPage({ title, establishmentId, children, accessLabel = "al aparcamiento", showParkingLink = true, publicHero = false }) {
  const location = useLocation(), client = useQueryClient(), session = useSession({ enabled: false });
  const [verification, setVerification] = useState({ state: "pending" });
  const request = useRef(null), busy = useRef(false), heading = useRef(null);
  const verify = useCallback(controller => refreshSession(client, { signal: controller.signal }).then(() => {
      if (!controller.signal.aborted) setVerification({ state: "ready", entry: location.key, session: client.getQueryData(sessionKey) });
    }, () => { if (!controller.signal.aborted) setVerification({ state: "error", entry: location.key }); })
    .finally(() => { if (!controller.signal.aborted) busy.current = false; }), [client, location.key]);
  useEffect(() => {
    const controller = new AbortController(); request.current = controller; busy.current = true;
    void verify(controller); return () => controller.abort();
  }, [verify]);
  function check() {
    if (busy.current) return;
    request.current?.abort(); const controller = new AbortController(); request.current = controller; busy.current = true;
    setVerification({ state: "pending", entry: location.key }); void verify(controller);
  }
  useEffect(() => { if (verification.state !== "pending") (publicHero ? heading.current?.querySelector("h1") : heading.current)?.focus(); }, [verification, publicHero]);
  const accessError = useCallback(async (status, source) => {
    if (client.getQueryData(sessionKey) !== source) return;
    if (status === 401) await replaceSession(client, anonymousSession, { expected: source });
    if (status === 403) {
      setVerification({ state: "denied", entry: location.key });
      await replaceSession(client, null, { expected: source });
    }
  }, [client, location.key]);
  const entered = verification.entry === location.key;
  const preselected = preselectedEstablishment(location.search);
  const destination = location.pathname + (location.pathname === "/aparcamiento" && preselected ? `?establecimiento=${preselected}` : "");
  if (entered && verification.state === "ready" && session.known && !session.authenticated) return <Navigate to={loginPath(destination)} replace />;
  const pending = !entered || verification.state === "pending" || session.isFetching;
  const verified = entered && verification.state === "ready" && session.authenticated && verification.session === session.data;
  const allowed = verified && (establishmentId === undefined || (isIdentifier(establishmentId) &&
    (session.data.user.administrativeRole === "general_administrator" ||
      (session.data.user.administrativeRole === "establishment_manager" && session.data.user.managedEstablishmentId === establishmentId))));
  return <>
    {publicHero && <div ref={heading}><PhotoHero image={{ small: "/images/parking/hero-1600.webp", medium: "/images/parking/hero-2560.webp", large: "/images/parking/hero-3840.webp", position: "center" }} titleId="parking-title" title={title} introduction="Tu moto a buen recaudo. Tú, a disfrutar de CafeRacer." titleTabIndex={-1} /></div>}
    <section className={styles.page} aria-labelledby="parking-title">
    {!publicHero && <><p className={styles.eyebrow}>{establishmentId ? "Gestión de establecimiento" : "Servicio CafeRacer"}</p>
    <h1 className={styles.title} id="parking-title" tabIndex={-1} ref={heading}>{title}</h1></>}
    {pending ? <p role="status">Comprobando el acceso {accessLabel}…</p>
      : allowed ? children(session.data.user, accessError)
        : <><p role="alert" className={styles.error}>{verified || verification.state === "denied"
          ? "Acceso denegado. Comprueba tu cuenta y el establecimiento autorizado."
          : "No se ha podido confirmar el acceso. Comprueba la sesión antes de continuar."}</p>
        <button className={styles.secondary} type="button" onClick={() => { if (!busy.current) void check(); }}>Comprobar sesión</button></>}
    {establishmentId && showParkingLink && <p><Link to="/aparcamiento">Consultar disponibilidad de aparcamiento</Link></p>}
  </section></>;
}
