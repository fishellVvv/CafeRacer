import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { refreshSession } from "../../auth/session.js";
import { loginPath } from "../../auth/auth.js";
import styles from "./AccountPage.module.css";

export default function AccountPage() {
  const client = useQueryClient(), session = useSession({ enabled: false });
  const location = useLocation();
  const [verification, setVerification] = useState({ state: "pending" });
  const [transitionKey, setTransitionKey] = useState(null);
  const leaving = transitionKey === location.key;
  const busy = useRef(true), heading = useRef(null), error = useRef(null), request = useRef(null);

  useEffect(() => {
    let active = true;
    busy.current = true;
    const controller = new AbortController(); request.current = controller;
    // Always cross the server boundary on entry, even with an infinitely fresh cached session.
    refreshSession(client, { signal: controller.signal }).then(result => {
      if (active) setVerification({ state: "ready", userId: result.user?.id, entryKey: location.key });
    }, () => {
      if (active) setVerification({ state: "error", entryKey: location.key });
    }).finally(() => { if (active) busy.current = false; });
    return () => { active = false; request.current?.abort(); };
  }, [client, location.key]);

  const valid = verification.state === "ready" && session.authenticated &&
    verification.entryKey === location.key && !session.isFetching && verification.userId === session.data.user.id;
  useEffect(() => {
    if (valid) heading.current?.focus();
    else if (verification.state === "error") error.current?.focus();
  }, [valid, verification]);

  async function retry() {
    if (busy.current) return;
    busy.current = true; setVerification({ state: "pending", entryKey: location.key });
    const controller = new AbortController(); request.current = controller;
    try {
      const result = await refreshSession(client, { signal: controller.signal });
      if (!controller.signal.aborted) setVerification({ state: "ready", userId: result.user?.id, entryKey: location.key });
    } catch { if (!controller.signal.aborted) setVerification({ state: "error", entryKey: location.key }); }
    finally { if (!controller.signal.aborted) busy.current = false; }
  }

  if (!leaving && verification.state === "ready" && verification.entryKey === location.key && session.known && !session.authenticated) {
    return <Navigate to={loginPath(location.pathname)} replace />;
  }
  const pending = leaving || verification.entryKey !== location.key || verification.state === "pending" || session.isFetching;
  return <section className={styles.page} aria-labelledby="account-title">
    <h1 id="account-title" ref={heading} tabIndex={-1} className={styles.title}>Mi cuenta</h1>
    {pending ? <p role="status" className={styles.status}>{leaving ? "Actualizando el acceso…" : "Comprobando la sesión para acceder a Mi cuenta…"}</p>
      : !valid ? <div className={styles.error}>
        <p ref={error} tabIndex={-1} role="alert">No se ha podido confirmar tu acceso a Mi cuenta. Comprueba la sesión antes de continuar.</p>
        <button type="button" className={styles.retry} onClick={retry}>Comprobar sesión</button>
      </div> : <div className={styles.layout}>
        <nav className={styles.navigation} aria-label="Navegación de Mi cuenta">
          <NavLink end to="/cuenta" className={styles.navLink}>Resumen</NavLink>
          <NavLink to="/cuenta/perfil" className={styles.navLink}>Perfil</NavLink>
          <NavLink to="/cuenta/membresia" className={styles.navLink}>Membresía</NavLink>
          <NavLink to="/cuenta/creditos" className={styles.navLink}>Créditos</NavLink>
          <NavLink to="/cuenta/reservas" className={styles.navLink}>Reservas</NavLink>
        </nav>
        <Outlet context={{ ...session.data.user, beginSessionTransition: () => setTransitionKey(location.key),
          cancelSessionTransition: () => setTransitionKey(null) }} />
      </div>}
  </section>;
}
