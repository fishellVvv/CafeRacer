import AccountDialog from "../../account/AccountDialog.jsx";
import admin from "../adminWorkbench.module.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { changeRoutePublication, routesKey } from "../../management/managedRoutes.js";
import shared from "../../workspace.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";
import styles from "./AdminRoutesPage.module.css";

export default function PublicationActions({ route, actor, dirty, onAccessError, onRefresh, onBusy, onFileBlock }) {
  const client = useQueryClient(), busy = useRef(false), request = useRef(null), opener = useRef(null);
  const returnFocus = useRef(false);
  const notify = useNotification();
  const [confirming, setConfirming] = useState(false), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState("");
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onFileBlock?.(confirming || pending || uncertain); return () => onFileBlock?.(false); }, [confirming, pending, uncertain, onFileBlock]);
  useLayoutEffect(() => {
    if (confirming || pending || !returnFocus.current) return;
    returnFocus.current = false;
    opener.current?.focus({ preventScroll: true });
  }, [confirming, pending]);
  const action = route.publicationStatus === "published" ? "withdraw" : "publish";
  function closeConfirmation() {
    returnFocus.current = true;
    setConfirming(false);
  }
  async function invalidate() {
    await Promise.all([client.invalidateQueries({ queryKey: ["routes"] }), client.invalidateQueries({ queryKey: ["private", "managed-routes"] })]);
  }
  async function execute() {
    if (busy.current || dirty || uncertain) return;
    busy.current = true; setPending(true); onBusy(true); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const updated = await changeRoutePublication(route.id, action, { signal: controller.signal, csrfToken });
      if (!current()) return;
      client.setQueryData([...routesKey(actor.id, null), route.id], updated);
      closeConfirmation(); await invalidate(); if (current()) notify?.({ type: "success", message: action === "publish" ? "Ruta publicada." : "Ruta retirada del catálogo." });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain)); closeConfirmation();
      if (!error.uncertain && ![404, 409].includes(error.status)) { notify?.({ type: "error", message: "No se ha podido completar la operación." }); return; }
      setMessage(error.uncertain ? "No se ha podido confirmar la operación. Consulta el estado persistido antes de continuar." : error.status === 409 ? "La ruta está incompleta o su estado no permite esta operación." : error.status === 404 ? "La ruta ya no está disponible." : "No se ha podido completar la operación.");
    } finally { busy.current = false; if (!controller.signal.aborted) { setPending(false); onBusy(false); } }
  }
  async function recover() {
    if (busy.current) return;
    busy.current = true; setPending(true); onBusy(true);
    try { const result = await onRefresh(); if (result.isSuccess) { await invalidate(); setUncertain(false); setMessage("Estado actualizado desde el servidor. Comprueba la publicación antes de decidir."); } else setMessage("No se ha podido consultar el estado. Inténtalo de nuevo."); }
    finally { busy.current = false; setPending(false); onBusy(false); }
  }
  return <section className={styles.publication} aria-label="Publicación de la ruta">
    {dirty && <p>Guarda o descarta los cambios pendientes antes de publicar o retirar.</p>}
    {message && <p role={uncertain || message.startsWith("No se") || message.startsWith("La ruta está incompleta") || message.startsWith("La ruta ya no está") ? "alert" : "status"} className={uncertain || message.startsWith("No se") || message.startsWith("La ruta está incompleta") || message.startsWith("La ruta ya no está") ? shared.error : undefined}>{message}</p>}
    {uncertain ? <button ref={opener} type="button" className={shared.secondary} disabled={pending} onClick={recover}>Consultar estado persistido</button> :
      <button ref={opener} type="button" className={action === "withdraw" ? styles.destructive : styles.publicationButton} disabled={dirty || pending} onClick={() => setConfirming(true)}>{action === "publish" ? "Publicar" : "Retirar"}</button>}
    {confirming && <AccountDialog eyebrow="Administración general" title={action === "publish" ? "Confirmar publicación" : "Confirmar retirada"}
      titleId="publication-title" opener={opener} pending={pending} onClose={closeConfirmation}>
      <div className={admin.content}>
          {action === "publish" ? <><p>La ruta pasará al catálogo público. Debe tener los datos obligatorios válidos y un recorrido completo.</p>
            {route.responsibleEstablishmentId !== null ? <p>La primera publicación transfiere permanentemente la responsabilidad a administración central. Una retirada posterior no la devuelve al establecimiento.</p> : <p>La responsabilidad permanece en administración central.</p>}</>
            : <p>La ruta saldrá del catálogo público. Se conservan datos, recorrido y asociaciones históricas; no se cancelan salidas ni reservas y la responsabilidad no vuelve al establecimiento.</p>}
          <div className={admin.actions}><button type="button" className={shared.secondary} disabled={pending} onClick={closeConfirmation}>Cancelar</button>
            <button type="button" className={shared.button} disabled={pending || dirty} onClick={execute}>{pending ? "Procesando…" : action === "publish" ? "Confirmar publicación" : "Confirmar retirada"}</button></div>
      </div>
    </AccountDialog>}
  </section>;
}
