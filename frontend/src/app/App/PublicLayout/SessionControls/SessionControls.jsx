import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../../features/auth/auth.js";
import { useSession } from "../../../../features/auth/useSession.js";
import { anonymousSession, logoutSession, refreshSession, replaceSession, sessionKey } from "../../../../features/auth/session.js";
import layout from "../PublicLayout.module.css";
import styles from "./SessionControls.module.css";

export default function SessionControls({ children, navigationOpen, accountOpen, onToggleAccount, onCloseAccount }) {
  const location = useLocation();
  const privateEntry = /^\/(?:cuenta|admin|gestion|aparcamiento)(?:\/|$)/i.test(location.pathname);
  // Private page boundaries own their mandatory entry checks; the header only observes them.
  const session = useSession({ enabled: !privateEntry });
  const client = useQueryClient();
  // Cached account options can stay available while entry verification confirms the displayed identity.
  const sessionVersion = client.getQueryState(sessionKey)?.dataUpdateCount ?? 0;
  const [entry, setEntry] = useState({ key: location.key, sessionVersion });
  if (entry.key !== location.key) setEntry({ key: location.key, sessionVersion });
  const lock = useRef(false), request = useRef(null), message = useRef(null);
  const [pending, setPending] = useState(false), [feedback, setFeedback] = useState(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (feedback) message.current?.focus(); }, [feedback]);

  async function check() {
    if (lock.current) return;
    lock.current = true; setPending(true);
    try { await refreshSession(client); onCloseAccount(); setFeedback(null); }
    catch { setFeedback({ error: true, text: "No se ha podido comprobar la sesión. Revisa la conexión." }); }
    finally { lock.current = false; setPending(false); }
  }

  async function logout() {
    if (lock.current) return;
    lock.current = true; setPending(true); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    let submitted = false;
    try {
      {
        const csrfToken = await getCsrf({ signal: controller.signal });
        if (controller.signal.aborted) return;
        submitted = true;
        await logoutSession({ csrfToken, signal: controller.signal });
      }
      await replaceSession(client, anonymousSession);
      onCloseAccount();
      if (!controller.signal.aborted) setFeedback({ error: false, text: "Sesión cerrada." });
    } catch (error) {
      if (controller.signal.aborted) {
        if (submitted) await replaceSession(client);
        return;
      }
      if (error.uncertain) {
        await replaceSession(client);
        onCloseAccount();
        setFeedback({ error: true, text: "No se ha podido confirmar el cierre. Comprueba el estado de la sesión antes de continuar." });
      } else if (error.status === 403 || error.status === 401) {
        try {
          const current = await refreshSession(client);
          if (!current.authenticated) onCloseAccount();
          setFeedback({ error: true, text: current.authenticated
            ? "No se ha confirmado el cierre. Puedes solicitarlo de nuevo para comprobar la seguridad del envío."
            : "La sesión ya no está activa." });
        } catch {
          await replaceSession(client);
          onCloseAccount();
          setFeedback({ error: true, text: "No se ha confirmado el cierre ni se ha podido comprobar la sesión." });
        }
      } else {
        setFeedback({ error: true, text: "No se ha podido preparar el cierre de sesión. Revisa la conexión y vuelve a solicitarlo." });
      }
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const user = session.authenticated ? session.data.user : null;
  const showIdentity = !privateEntry || (entry.key === location.key && sessionVersion > entry.sessionVersion && !session.isFetching);
  const name = showIdentity ? user?.name.trim() : null;
  const canManage = ["establishment_manager", "general_administrator"].includes(user?.administrativeRole);

  return <>
    <div id="menu-principal" className={`${layout.dropdown} ${layout.navigationPanel} ${navigationOpen ? layout.menuOpen : ""}`}>
      {children}
      {!user && <div className={layout.access}>
        {session.known ? <>
          <NavLink className={styles.accessButton} to="/iniciar-sesion">Iniciar sesión</NavLink>
          <NavLink className={`${layout.navLink} ${layout.registration}`} to="/registro">Crear cuenta</NavLink>
        </> : session.isPending || session.isFetching ? <span className={styles.waiting}>Comprobando acceso…</span>
          : <button className={styles.accessButton} type="button" onClick={check} disabled={pending}>Comprobar acceso</button>}
      </div>}
    </div>
    {user && <div className={`${layout.account} ${styles.account}`}>
      <button className={styles.accountButton} type="button" aria-label={name ? `Opciones de cuenta de ${name}` : "Opciones de cuenta"}
        aria-expanded={accountOpen} aria-controls="opciones-cuenta" onClick={onToggleAccount}>
        {name && <span className={`${layout.accountName} ${styles.accountName}`}>{name}</span>}
        <span className={styles.avatar} aria-hidden="true">{name ? [...name][0].toLocaleUpperCase("es") :
          <svg className={styles.userIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>}
        </span>
      </button>
      <div id="opciones-cuenta" className={`${layout.dropdown} ${styles.accountMenu}`} hidden={!accountOpen}>
        <NavLink className={styles.accountOption} to="/cuenta" end>Mi cuenta</NavLink>
        {canManage && <NavLink className={styles.accountOption} to="/gestion" end>Gestionar establecimiento</NavLink>}
        {user.administrativeRole === "general_administrator" &&
          <NavLink className={styles.accountOption} to="/admin" end>Administración general</NavLink>}
        <button className={styles.accountOption} type="button" onClick={logout} disabled={pending || session.isFetching}>
          {pending ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </div>
    </div>}
    {feedback && <p ref={message} tabIndex={-1} role={feedback.error ? "alert" : "status"}
      className={`${layout.feedback} ${styles.feedback} ${feedback.error ? styles.error : styles.success}`}>{feedback.text}</p>}
  </>;
}
