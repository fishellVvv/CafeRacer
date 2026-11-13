import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, NavLink, useLocation } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { loginPath } from "../../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../../auth/session.js";
import styles from "../../workspace.module.css";

export default function AdminPage({ title, children }) {
  const client = useQueryClient(), session = useSession({ enabled: false }), location = useLocation();
  const [verification, setVerification] = useState({ state: "pending" });
  const request = useRef(null), busy = useRef(false), heading = useRef(null);
  useEffect(() => {
    const controller = new AbortController(); request.current = controller; busy.current = true;
    refreshSession(client, { signal: controller.signal }).then(() => {
      if (!controller.signal.aborted) setVerification({ state: "ready", session: client.getQueryData(sessionKey), entryKey: location.key });
    }, () => {
      if (!controller.signal.aborted) setVerification({ state: "error", entryKey: location.key });
    }).finally(() => { if (!controller.signal.aborted) busy.current = false; });
    return () => controller.abort();
  }, [client, location.key]);
  useEffect(() => { if (verification.state !== "pending") heading.current?.focus(); }, [verification]);

  const accessError = useCallback(async (status, source) => {
    if (status === 401) await replaceSession(client, anonymousSession, { expected: source });
    if (status === 403) {
      setVerification({ state: "denied", entryKey: location.key });
      await replaceSession(client, null, { expected: source });
    }
  }, [client, location.key]);

  async function check() {
    if (busy.current) return;
    busy.current = true; setVerification({ state: "pending", entryKey: location.key });
    const controller = new AbortController(); request.current = controller;
    try {
      await refreshSession(client, { signal: controller.signal });
      if (!controller.signal.aborted) setVerification({ state: "ready", session: client.getQueryData(sessionKey), entryKey: location.key });
    } catch { if (!controller.signal.aborted) setVerification({ state: "error", entryKey: location.key }); }
    finally { if (!controller.signal.aborted) busy.current = false; }
  }
  useEffect(() => () => request.current?.abort(), []);

  const entered = verification.entryKey === location.key;
  if (entered && verification.state === "ready" && session.known && !session.authenticated) return <Navigate to={loginPath(location.pathname)} replace />;
  const pending = !entered || verification.state === "pending" || session.isFetching;
  const verified = entered && verification.state === "ready" && session.authenticated && verification.session === session.data;
  const denied = verification.state === "denied" || (verified && session.data.user.administrativeRole !== "general_administrator");
  const titleHeading = <h1 id="admin-title" ref={heading} tabIndex={-1} className={styles.title}>{title}</h1>;
  return <section className={styles.page} aria-labelledby="admin-title">
    <p className={styles.eyebrow}>Administración general</p>
    {verified && !pending && !denied ? <div className={styles.workspace}>
      <nav className={styles.navigation} aria-label="Navegación de administración general">
        <NavLink className={styles.navLink} to="/admin" end>Resumen general</NavLink>
        <NavLink className={styles.navLink} to="/admin/establecimientos">Establecimientos</NavLink>
        <NavLink className={styles.navLink} to="/admin/rutas">Rutas</NavLink>
        <NavLink className={styles.navLink} to="/admin/merchandising">Merchandising</NavLink>
        <NavLink className={styles.navLink} to="/admin/usuarios">Usuarios</NavLink>
        <NavLink className={styles.navLink} to="/admin/membresias">Membresías</NavLink>
        <NavLink className={styles.navLink} to="/admin/creditos">Créditos</NavLink>
        <NavLink className={styles.navLink} to="/admin/trazabilidad">Trazabilidad</NavLink>
      </nav>
      <div className={styles.content}>{titleHeading}{children(session.data.user, accessError)}</div>
    </div> : <>{titleHeading}{pending ? <p role="status">Comprobando la sesión para acceder a la administración…</p>
      : denied ? <div className={styles.error}><p role="alert">Acceso denegado. Se requiere una cuenta de administrador general.</p>
        <button className={styles.secondary} type="button" onClick={check}>Comprobar sesión</button></div>
        : !verified ? <div className={styles.error}><p role="alert">No se ha podido confirmar el acceso. Comprueba la sesión antes de continuar.</p>
          <button className={styles.secondary} type="button" onClick={check}>Comprobar sesión</button></div>
          : null}</>}
  </section>;
}
