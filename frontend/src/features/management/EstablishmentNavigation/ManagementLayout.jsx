import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { matchPath, Navigate, Outlet, useLocation, useParams } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { isIdentifier, loginPath } from "../../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../../auth/session.js";
import WorkspaceNavigation from "../../WorkspaceNavigation.jsx";
import LazyRouteBoundary from "../../../app/App/PublicLayout/LazyRouteBoundary.jsx";
import styles from "../../account/AccountPage/AccountPage.module.css";
import { ManagementContext } from "./ManagementContext.js";
import ManagementSelector from "./ManagementSelector.jsx";

export default function ManagementLayout() {
  const { establecimientoId } = useParams();
  return <ManagementEntry key={establecimientoId} id={establecimientoId} />;
}
function ManagementEntry({ id }) {
  const client = useQueryClient(), session = useSession({ enabled: false }), location = useLocation();
  const base = `/gestion/establecimientos/${id}`;
  const sections = [
    { path: base, title: "Resumen", end: true },
    ...[["informacion", "Información"], ["eventos", "Eventos"], ["salidas", "Salidas"], ["rutas", "Rutas"], ["aparcamiento", "Aparcamiento"], ["reservas", "Reservas y participantes"], ["creditos", "Créditos promocionales"]].map(([path, title]) => ({ path: `${base}/${path}`, title })),
  ];
  const currentSection = sections.find(({ path, end }) => matchPath({ path, end: !!end }, location.pathname)) ?? sections[0];
  const [verification, setVerification] = useState({ state: "pending" });
  const request = useRef(null), busy = useRef(false), heading = useRef(null);
  useEffect(() => {
    const controller = new AbortController(); request.current = controller; busy.current = true;
    refreshSession(client, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setVerification({ state: "ready", user: result.user });
    }, () => { if (!controller.signal.aborted) setVerification({ state: "error" }); })
      .finally(() => { if (!controller.signal.aborted) busy.current = false; });
    return () => controller.abort();
  }, [client, id]);
  const accessError = useCallback(async (status, source) => {
    if (client.getQueryData(sessionKey) !== source) return;
    if (status === 401) await replaceSession(client, anonymousSession, { expected: source });
    if (status === 403) { setVerification({ state: "denied" }); await replaceSession(client, null, { expected: source }); }
  }, [client]);
  async function check() {
    if (busy.current) return;
    busy.current = true; setVerification({ state: "pending" });
    const controller = new AbortController(); request.current = controller;
    try { const result = await refreshSession(client, { signal: controller.signal }); if (!controller.signal.aborted) setVerification({ state: "ready", user: result.user }); }
    catch { if (!controller.signal.aborted) setVerification({ state: "error" }); }
    finally { if (!controller.signal.aborted) busy.current = false; }
  }
  useEffect(() => () => request.current?.abort(), []);
  const verified = verification.state === "ready" && session.authenticated && !session.isFetching &&
    ["id", "administrativeRole", "managedEstablishmentId"].every(field => verification.user?.[field] === session.data.user[field]);
  const allowed = verified && isIdentifier(id) && (session.data.user.administrativeRole === "general_administrator" ||
    (session.data.user.administrativeRole === "establishment_manager" && session.data.user.managedEstablishmentId === id));
  const denied = verification.state === "denied" || (verified && !allowed);
  useEffect(() => { if (verification.state !== "pending" && !session.isFetching) heading.current?.focus(); }, [verification, session.isFetching]);
  if (verification.state === "ready" && session.known && !session.authenticated) return <Navigate to={loginPath(location.pathname)} replace />;
  const pending = verification.state === "pending" || session.isFetching;
  return <section className={styles.page} aria-labelledby="management-title"><div className={allowed && !pending ? styles.layout : undefined}>
    {allowed && !pending && <WorkspaceNavigation sections={sections} currentSection={currentSection} label="Gestión del establecimiento" ariaLabel="Gestión del establecimiento" controlsId="management-navigation-links"><ManagementSelector actor={session.data.user} id={id} section={currentSection.path.slice(base.length)} onAccessError={accessError} /></WorkspaceNavigation>}
    <div className={styles.content}><p className={styles.eyebrow}>Gestión de establecimientos</p><h1 id="management-title" ref={heading} tabIndex={-1} className={styles.title}>{currentSection.title}</h1>
      {pending ? <p role="status">Comprobando la sesión y el establecimiento asignado…</p>
        : !allowed ? <div className={styles.error}><p role="alert">{denied ? "Acceso denegado. Comprueba tu cuenta y el establecimiento autorizado." : "No se ha podido confirmar el acceso. Comprueba la sesión antes de continuar."}</p><button type="button" className={styles.retry} onClick={check}>Comprobar sesión</button></div>
          : <ManagementContext.Provider value={{ actor: session.data.user, accessError, establishmentId: id }}><LazyRouteBoundary key={location.pathname}><Suspense fallback={<p role="status">Cargando sección…</p>}><Outlet /></Suspense></LazyRouteBoundary></ManagementContext.Provider>}
    </div></div></section>;
}
