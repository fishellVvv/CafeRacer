import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { loginPath } from "../../auth/auth.js";
import { useSession } from "../../auth/useSession.js";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { readGpx, saveGpx } from "./downloadGpx.js";
import shared from "../../workspace.module.css";

export default function GpxDownload({ resourceType = "route", resourceId, hasGpx, disabled = false, onAccessError }) {
  const client = useQueryClient(), session = useSession(), location = useLocation();
  const [pending, setPending] = useState(false), [denied, setDenied] = useState(false), [message, setMessage] = useState("");
  const lock = useRef(false), request = useRef(null), button = useRef(null), close = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (denied) close.current?.focus(); }, [denied]);
  function dismiss() { setDenied(false); button.current?.focus(); }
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
    {!hasGpx ? <p>No hay archivo GPX asociado.</p> : <button ref={button} type="button" className={shared.button} disabled={disabled || pending || !session.known} onClick={download}>{pending ? "Descargando GPX…" : "Descargar GPX"}</button>}
    {hasGpx && !session.known && (session.isError ? <button type="button" className={shared.secondary} disabled={session.isFetching} onClick={() => session.refetch()}>Reintentar sesión</button> : <p role="status">Comprobando sesión…</p>)}
    {message && <p role={message === "Descarga iniciada." ? "status" : "alert"}>{message}</p>}
    {denied && <section role="dialog" aria-modal="true" aria-label="Acceso al archivo GPX" className={shared.confirmation} onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); dismiss(); }
      if (event.key === "Tab") {
        const controls = [...event.currentTarget.querySelectorAll("a[href], button")], index = controls.indexOf(document.activeElement);
        event.preventDefault(); controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
      }
    }}>
      <h2>Acceso al archivo GPX</h2>
      <p>{adminReview ? "No se puede acceder al archivo con esta sesión. Comprueba que tu cuenta siga activa." : "Para descargar el GPX necesitas una cuenta activa y una membresía vigente. El servidor comprueba el acceso en cada descarga."}</p>
      {!session.authenticated ? <p><Link to="/registro">Registrarse</Link> · <Link to={loginPath(location.pathname)}>Iniciar sesión</Link></p>
        : <p>{adminReview ? <Link to="/cuenta">Consultar mi cuenta</Link> : <Link to="/cuenta/membresia">Consultar mi membresía</Link>}</p>}
      <button ref={close} type="button" className={shared.secondary} onClick={dismiss}>Cerrar explicación</button>
    </section>}
  </section>;
}
