import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useNotification } from "../../../NotificationProvider/useNotification.js";
import { getCsrf } from "../../../../features/auth/auth.js";
import { useSession } from "../../../../features/auth/useSession.js";
import { anonymousSession, logoutSession, refreshSession, replaceSession, sessionKey } from "../../../../features/auth/session.js";
import layout from "../PublicLayout.module.css";
import styles from "./SessionControls.module.css";

function AccountMark({ initial, avatar = false }) {
  return <span className={`${styles.accountMark} ${avatar ? styles.avatar : ""}`} aria-hidden="true">
    {initial ?? <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="14" cy="10" r="4" />
      <path d="M6 23a8 8 0 0 1 16 0" />
    </svg>}
  </span>;
}

export default function SessionControls({ children, navigationOpen, accountOpen, onToggleAccount, onCloseAccount, onOpenLogin, onOpenManagement }) {
  const location = useLocation();
  const notify = useNotification();
  const privateEntry = /^\/(?:cuenta|admin|gestion|aparcamiento)(?:\/|$)/i.test(location.pathname);
  // Private page boundaries own their mandatory entry checks; the header only observes them.
  const session = useSession({ enabled: !privateEntry });
  const client = useQueryClient();
  // Cached account options can stay available while entry verification confirms the displayed identity.
  const sessionVersion = client.getQueryState(sessionKey)?.dataUpdateCount ?? 0;
  const area = location.pathname.match(/^\/(cuenta|admin)(?:\/|$)/i);
  const management = location.pathname.match(/^\/gestion\/establecimientos\/[^/]+/i);
  const entryKey = area ? `/${area[1].toLowerCase()}` : management?.[0] ?? location.key;
  const [entry, setEntry] = useState({ key: entryKey, sessionVersion });
  if (entry.key !== entryKey) setEntry({ key: entryKey, sessionVersion });
  const lock = useRef(false), request = useRef(null), message = useRef(null);
  const [pending, setPending] = useState(false), [feedback, setFeedback] = useState(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (feedback) message.current?.focus(); }, [feedback]);

  async function check() {
    if (lock.current) return;
    lock.current = true; setPending(true);
    try { await refreshSession(client); onCloseAccount(); setFeedback(null); }
    catch { setFeedback("No se ha podido comprobar la sesión. Revisa la conexión."); }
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
      if (!controller.signal.aborted) notify({ type: "success", message: "Sesión cerrada." });
    } catch (error) {
      if (controller.signal.aborted) {
        if (submitted) await replaceSession(client);
        return;
      }
      if (error.uncertain) {
        await replaceSession(client);
        onCloseAccount();
        setFeedback("No se ha podido confirmar el cierre. Comprueba el estado de la sesión antes de continuar.");
      } else if (error.status === 403 || error.status === 401) {
        try {
          const current = await refreshSession(client);
          if (!current.authenticated) onCloseAccount();
          setFeedback(current.authenticated
            ? "No se ha confirmado el cierre. Puedes solicitarlo de nuevo para comprobar la seguridad del envío."
            : "La sesión ya no está activa.");
        } catch {
          await replaceSession(client);
          onCloseAccount();
          setFeedback("No se ha confirmado el cierre ni se ha podido comprobar la sesión.");
        }
      } else {
        setFeedback("No se ha podido preparar el cierre de sesión. Revisa la conexión y vuelve a solicitarlo.");
      }
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const user = session.authenticated ? session.data.user : null;
  const showIdentity = !privateEntry || (entry.key === entryKey && sessionVersion > entry.sessionVersion && !session.isFetching);
  const name = showIdentity ? user?.name.trim() : null;
  const canManage = ["establishment_manager", "general_administrator"].includes(user?.administrativeRole);

  return <>
    <div id="menu-principal" className={`${layout.dropdown} ${layout.navigationPanel} ${navigationOpen ? layout.menuOpen : ""}`}>
      {children}
    </div>
    <div className={`${layout.account} ${styles.account}`}>
      {user ? <>
        <button className={styles.accessButton} type="button" aria-label={name ? `Opciones de cuenta de ${name}` : "Opciones de cuenta"}
          aria-expanded={accountOpen} aria-controls="opciones-cuenta" onClick={onToggleAccount}>
          <AccountMark initial={name ? [...name][0].toLocaleUpperCase("es") : undefined} avatar />
          {name && <span className={styles.accessLabel}>{name}</span>}
        </button>
        <div id="opciones-cuenta" className={`${layout.dropdown} ${styles.accountMenu}`} hidden={!accountOpen}>
          <NavLink className={layout.navLink} to="/cuenta" end>Mi cuenta</NavLink>
          {canManage && <NavLink className={layout.navLink} to={user.administrativeRole === "establishment_manager" && user.managedEstablishmentId ? `/gestion/establecimientos/${user.managedEstablishmentId}` : "/gestion"} end onClick={user.administrativeRole === "general_administrator" ? onOpenManagement : undefined}>Gestionar establecimiento</NavLink>}
          {user.administrativeRole === "general_administrator" &&
            <NavLink className={layout.navLink} to="/admin" end>Administración general</NavLink>}
          <button className={`${layout.navLink} ${styles.logoutOption}`} type="button" onClick={logout} disabled={pending || session.isFetching}>
            {pending ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </div>
      </> : session.known ? (
        <NavLink className={styles.accessButton} to="/iniciar-sesion" aria-label="Iniciar sesión" aria-haspopup="dialog" onClick={onOpenLogin}>
          <AccountMark />
          <span className={styles.accessLabel}>Iniciar sesión</span>
        </NavLink>
      ) : session.isPending || session.isFetching ? (
        <span className={`${styles.accessButton} ${styles.waiting}`} role="status">
          <AccountMark />
          <span className={styles.waitingLabel}>Comprobando acceso…</span>
        </span>
      ) : (
        <button className={`${styles.accessButton} ${styles.retry}`} type="button" onClick={check} disabled={pending} aria-label="Comprobar acceso">
          <AccountMark />
          <span className={styles.accessLabel}>Comprobar acceso</span>
        </button>
      )}
    </div>
    {feedback && <p ref={message} tabIndex={-1} role="alert" className={`${layout.feedback} ${styles.feedback}`}>{feedback}</p>}
  </>;
}
