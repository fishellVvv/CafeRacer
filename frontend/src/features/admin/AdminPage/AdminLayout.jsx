import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { matchPath, Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { loginPath } from "../../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../../auth/session.js";
import WorkspaceNavigation from "../../WorkspaceNavigation.jsx";
import LazyRouteBoundary from "../../../app/App/PublicLayout/LazyRouteBoundary.jsx";
import styles from "../../account/AccountPage/AccountPage.module.css";

const sections = [
  { path: "/admin", title: "Resumen", end: true },
  { path: "/admin/establecimientos", title: "Establecimientos" },
  { path: "/admin/usuarios", title: "Usuarios" },
  { path: "/admin/membresias", title: "Membresías" },
  { path: "/admin/creditos", title: "Créditos" },
  { path: "/admin/rutas", title: "Rutas" },
  { path: "/admin/merchandising", title: "Merchandising" },
  { path: "/admin/trazabilidad", title: "Trazabilidad" },
];

export default function AdminLayout() {
  const client = useQueryClient(), session = useSession({ enabled: false }), location = useLocation();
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
  }, [client]);
  const accessError = useCallback(async (status, source) => {
    if (status === 401) await replaceSession(client, anonymousSession, { expected: source });
    if (status === 403 && client.getQueryData(sessionKey) === source) {
      setVerification({ state: "denied" });
      await replaceSession(client, null, { expected: source });
    }
  }, [client]);
  async function check() {
    if (busy.current) return;
    busy.current = true; setVerification({ state: "pending" });
    const controller = new AbortController(); request.current = controller;
    try {
      const result = await refreshSession(client, { signal: controller.signal });
      if (!controller.signal.aborted) setVerification({ state: "ready", user: result.user });
    } catch { if (!controller.signal.aborted) setVerification({ state: "error" }); }
    finally { if (!controller.signal.aborted) busy.current = false; }
  }
  useEffect(() => () => request.current?.abort(), []);
  const verified = verification.state === "ready" && session.authenticated && !session.isFetching &&
    ["id", "administrativeRole", "managedEstablishmentId"].every(field => verification.user?.[field] === session.data.user[field]);
  const denied = verification.state === "denied" || (verified && session.data.user.administrativeRole !== "general_administrator");
  useEffect(() => { if (verification.state !== "pending" && !session.isFetching) heading.current?.focus(); }, [verification, session.isFetching]);
  if (verification.state === "ready" && session.known && !session.authenticated) return <Navigate to={loginPath(location.pathname)} replace />;
  const pending = verification.state === "pending" || session.isFetching;
  const allowed = verified && !denied && !pending;
  return <section className={styles.page} aria-labelledby="admin-title">
    <div className={allowed ? styles.layout : undefined}>
      {allowed && <WorkspaceNavigation sections={sections} currentSection={currentSection} label="administración general" controlsId="admin-navigation-links" />}
      <div className={styles.content}>
        <p className={styles.eyebrow}>Administración general</p>
        <h1 id="admin-title" ref={heading} tabIndex={-1} className={styles.title}>{currentSection.title}</h1>
        {pending ? <p role="status">Comprobando la sesión para acceder a la administración…</p>
          : denied ? <div className={styles.error}><p role="alert">Acceso denegado. Se requiere una cuenta de administrador general.</p><button className={styles.retry} type="button" onClick={check}>Comprobar sesión</button></div>
            : !verified ? <div className={styles.error}><p role="alert">No se ha podido confirmar el acceso. Comprueba la sesión antes de continuar.</p><button className={styles.retry} type="button" onClick={check}>Comprobar sesión</button></div>
              : <LazyRouteBoundary key={location.pathname}><Suspense fallback={<p role="status">Cargando sección…</p>}><Outlet context={{ actor: session.data.user, accessError }} /></Suspense></LazyRouteBoundary>}
      </div>
    </div>
  </section>;
}
