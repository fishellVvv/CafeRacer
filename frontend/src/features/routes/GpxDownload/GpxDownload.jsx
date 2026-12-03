import { useEffect, useId, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { loginPath } from "../../auth/auth.js";
import { useSession } from "../../auth/useSession.js";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { readGpx, saveGpx } from "./downloadGpx.js";
import shared from "../../workspace.module.css";
import dialogStyles from "../../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import actions from "../../../styles/actionButtons.module.css";
import styles from "./GpxDownload.module.css";

export default function GpxDownload({ resourceType = "route", resourceId, hasGpx, disabled = false, onAccessError, secondary = false }) {
  const client = useQueryClient(), session = useSession(), location = useLocation();
  const [pending, setPending] = useState(false), [denied, setDenied] = useState(false), [message, setMessage] = useState("");
  const titleId = useId();
  const lock = useRef(false), request = useRef(null), button = useRef(null), dialog = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (denied) dialog.current.showModal();
  }, [denied]);
  function dismiss() { dialog.current.close(); }
  async function download() {
    if (lock.current || disabled || !hasGpx) return;
    lock.current = true; setPending(true); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const blob = await readGpx(resourceType, resourceId, controller.signal); if (!current()) return;
      saveGpx(blob); setMessage("Descarga iniciada.");
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) {
        if (onAccessError) { await onAccessError(error.status, source); return; }
        if (error.status === 401 && !await replaceSession(client, anonymousSession, { expected: source })) return;
        if (!controller.signal.aborted) setDenied(true);
      } else setMessage(error.status === 404 ? "El GPX ya no está disponible en este contexto. Actualiza la ficha." : "No se ha podido descargar el GPX. Inténtalo de nuevo.");
    } finally { lock.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  const adminReview = resourceType === "route" && session.data?.user?.administrativeRole === "general_administrator";
  return <section aria-label="Descarga GPX" aria-busy={pending}>
    {!hasGpx ? <p>No hay archivo GPX asociado.</p> : <button ref={button} type="button"
      className={secondary ? `${shared.secondary} ${styles.downloadButton}` : shared.button}
      disabled={disabled || pending || !session.known} onClick={download}>
      {secondary && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></svg>}
      {pending ? "Descargando GPX…" : "Descargar GPX"}
    </button>}
    {hasGpx && !session.known && (session.isError ? <button type="button" className={shared.secondary} disabled={session.isFetching} onClick={() => session.refetch()}>Reintentar sesión</button> : <p role="status">Comprobando sesión…</p>)}
    {message && <p role={message === "Descarga iniciada." ? "status" : "alert"}>{message}</p>}
    {denied && <dialog ref={dialog} className={dialogStyles.dialog} aria-labelledby={titleId}
      onClose={() => { setDenied(false); button.current?.focus(); }}>
      <div className={dialogStyles.header}>
        <h2 id={titleId} className={dialogStyles.title}>{!session.authenticated ? "Inicia sesión" : adminReview ? "Acceso al archivo GPX" : "Membresía activa"}</h2>
      </div>
      <div className={dialogStyles.content}>
        <p>{!session.authenticated ? "Para descargar el archivo GPX necesitas iniciar sesión y disponer de una membresía activa."
          : adminReview ? "No se puede acceder al archivo con esta sesión. Comprueba que tu cuenta siga activa."
            : "Para descargar el archivo GPX necesitas disponer de una membresía activa."}</p>
        <div className={styles.actions}>
          {!session.authenticated ? <Link className={actions.primary} to={loginPath(location.pathname)}>Iniciar sesión</Link>
            : <Link className={actions.primary} to={adminReview ? "/cuenta" : "/cuenta/membresia"}>{adminReview ? "Consultar mi cuenta" : "Consultar mi membresía"}</Link>}
          <button type="button" className={actions.secondary} onClick={dismiss}>Cancelar</button>
        </div>
      </div>
    </dialog>}
  </section>;
}
