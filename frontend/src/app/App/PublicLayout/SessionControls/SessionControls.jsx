import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../../features/auth/auth.js";
import { useSession } from "../../../../features/auth/useSession.js";
import { anonymousSession, logoutSession, refreshSession, replaceSession } from "../../../../features/auth/session.js";
import layout from "../PublicLayout.module.css";
import styles from "./SessionControls.module.css";

export default function SessionControls() {
  const location = useLocation();
  // Private page boundaries own their mandatory entry checks; the header only observes them.
  const session = useSession({ enabled: !/^\/(?:cuenta|admin|gestion|aparcamiento)(?:\/|$)/i.test(location.pathname) }), client = useQueryClient();
  const lock = useRef(false), request = useRef(null), message = useRef(null);
  const [pending, setPending] = useState(false), [feedback, setFeedback] = useState(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (feedback) message.current?.focus(); }, [feedback]);

  async function check() {
    if (lock.current) return;
    lock.current = true; setPending(true);
    try { await refreshSession(client); setFeedback(null); }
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
      if (!controller.signal.aborted) setFeedback({ error: false, text: "Sesión cerrada." });
    } catch (error) {
      if (controller.signal.aborted) {
        if (submitted) await replaceSession(client);
        return;
      }
      if (error.uncertain) {
        await replaceSession(client);
        setFeedback({ error: true, text: "No se ha podido confirmar el cierre. Comprueba el estado de la sesión antes de continuar." });
      } else if (error.status === 403 || error.status === 401) {
        try {
          const current = await refreshSession(client);
          setFeedback({ error: true, text: current.authenticated
            ? "No se ha confirmado el cierre. Puedes solicitarlo de nuevo para comprobar la seguridad del envío."
            : "La sesión ya no está activa." });
        } catch {
          await replaceSession(client);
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

  return <div className={styles.controls}>
    <div className={styles.actions}>
      {session.authenticated ? <>
        <NavLink className={layout.navLink} to="/cuenta">Mi cuenta</NavLink>
        {["establishment_manager", "general_administrator"].includes(session.data.user.administrativeRole) && <NavLink className={layout.navLink} to="/gestion">Gestionar establecimiento</NavLink>}
        {session.data.user.administrativeRole === "establishment_manager" && session.data.user.managedEstablishmentId &&
          <><NavLink className={layout.navLink} to={`/gestion/establecimientos/${session.data.user.managedEstablishmentId}/informacion`}>Información operativa</NavLink>
            <NavLink className={layout.navLink} to={`/gestion/establecimientos/${session.data.user.managedEstablishmentId}/eventos`}>Gestionar eventos</NavLink>
            <NavLink className={layout.navLink} to={`/gestion/establecimientos/${session.data.user.managedEstablishmentId}/salidas`}>Gestionar salidas</NavLink>
            <NavLink className={layout.navLink} to={`/gestion/establecimientos/${session.data.user.managedEstablishmentId}/rutas`}>Gestionar rutas</NavLink>
            <NavLink className={layout.navLink} to={`/gestion/establecimientos/${session.data.user.managedEstablishmentId}/creditos`}>Créditos promocionales</NavLink>
            <NavLink className={layout.navLink} to={`/gestion/establecimientos/${session.data.user.managedEstablishmentId}/aparcamiento`}>Gestionar aparcamiento</NavLink></>}
        {session.data.user.administrativeRole === "general_administrator" &&
          <><NavLink className={layout.navLink} to="/admin" end>Resumen administrativo</NavLink><NavLink className={layout.navLink} to="/admin/establecimientos">Administración de establecimientos</NavLink>
            <NavLink className={layout.navLink} to="/admin/usuarios">Administración de usuarios</NavLink>
            <NavLink className={layout.navLink} to="/admin/membresias">Solicitudes de membresía</NavLink>
            <NavLink className={layout.navLink} to="/admin/creditos">Ajustes de créditos</NavLink></>}
        <button className={`${layout.navLink} ${styles.button}`} type="button" onClick={logout} disabled={pending || session.isFetching}>
        {pending ? "Cerrando sesión…" : "Cerrar sesión"}
      </button></> : session.known ? <>
        <NavLink className={layout.navLink} to="/registro">Crear cuenta</NavLink>
        <NavLink className={layout.navLink} to="/iniciar-sesion">Iniciar sesión</NavLink>
      </> : session.isPending || session.isFetching ? <span className={styles.waiting}>Comprobando acceso…</span>
        : <button className={`${layout.navLink} ${styles.button}`} type="button" onClick={check} disabled={pending}>Comprobar acceso</button>}
    </div>
    {feedback && <p ref={message} tabIndex={-1} role={feedback.error ? "alert" : "status"}
      className={`${styles.feedback} ${feedback.error ? styles.error : styles.success}`}>{feedback.text}</p>}
  </div>;
}
