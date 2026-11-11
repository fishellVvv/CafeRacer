import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { changeEventState, eventsKey } from "../managedEvents.js";
import shared from "../../workspace.module.css";

const labels = { publish: "Publicar evento", withdraw: "Retirar evento", cancel: "Cancelar evento" };
const success = { publish: "Evento publicado.", withdraw: "Evento retirado.", cancel: "Evento cancelado." };
export default function EventActions({ event, actor, establishmentId, dirty, busy: blocked, onBusy, onAccessError, onRefresh }) {
  const client = useQueryClient(), lock = useRef(false), request = useRef(null), dismiss = useRef(null);
  const [action, setAction] = useState(null), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [unavailable, setUnavailable] = useState(false), [message, setMessage] = useState("");
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (action) dismiss.current?.focus(); }, [action]);
  async function refreshRelated() {
    await Promise.all([client.invalidateQueries({ queryKey: eventsKey(actor.id, establishmentId), exact: true }),
      client.invalidateQueries({ queryKey: ["activities"] })]);
  }
  async function execute() {
    if (lock.current || dirty || blocked || uncertain || !action) return;
    lock.current = true; setPending(true); onBusy(true); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const token = await getCsrf({ signal: controller.signal });
      const result = await changeEventState(establishmentId, event, action, token, controller.signal);
      if (!current()) return; client.setQueryData([...eventsKey(actor.id, establishmentId), event.id], result);
      setAction(null); await refreshRelated(); if (current()) setMessage(success[action]);
    } catch (error) {
      if (!current()) return; if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain)); setUnavailable(error.status === 404); setAction(null);
      setMessage(error.uncertain ? "No se conoce el resultado. Consulta el estado persistido antes de decidir."
        : error.status === 409 ? "La operación no está permitida por el estado, el plazo o las reservas confirmadas."
          : error.status === 404 ? "El evento ya no está disponible en este establecimiento." : "No se ha podido completar la operación.");
    } finally { lock.current = false; if (!controller.signal.aborted) { setPending(false); onBusy(false); } }
  }
  async function recover() {
    if (lock.current || blocked) return; lock.current = true; setPending(true); onBusy(true);
    try { const result = await onRefresh(); if (result.isSuccess) { await refreshRelated(); setUncertain(false); setUnavailable(false); setMessage("Estado actualizado. Comprueba los datos antes de decidir."); }
      else setMessage("No se ha podido consultar el estado persistido. Inténtalo de nuevo."); }
    finally { lock.current = false; setPending(false); onBusy(false); }
  }
  return <section aria-label="Gestión del estado del evento">
    {dirty && <p>Guarda o descarta los cambios antes de cambiar el estado.</p>}
    {message && <p role={message.startsWith("Evento ") || message.startsWith("Estado actualizado") ? "status" : "alert"} className={uncertain ? shared.error : undefined}>{message}</p>}
    {uncertain || unavailable ? <button type="button" className={shared.secondary} disabled={pending || blocked} onClick={recover}>Consultar estado persistido</button> :
      !action ? <div className={shared.actions}>
        {event.publicationStatus === "published" ? <button type="button" className={shared.secondary} disabled={dirty || blocked} onClick={() => setAction("withdraw")}>{labels.withdraw}</button> :
          !event.cancelled && <button type="button" className={shared.secondary} disabled={dirty || blocked} onClick={() => setAction("publish")}>{labels.publish}</button>}
        {!event.cancelled && <button type="button" className={shared.secondary} disabled={dirty || blocked} onClick={() => setAction("cancel")}>{labels.cancel}</button>}
      </div> : <section role="alertdialog" aria-modal="true" aria-labelledby="event-action-title" className={shared.confirmation}>
        <h3 id="event-action-title">{action === "publish" ? "Confirmar publicación" : action === "withdraw" ? "Confirmar retirada" : "Confirmar cancelación"}</h3>
        {action === "publish" ? <p>El evento se mostrará en la Agenda cuando corresponda.</p> : action === "withdraw" ?
          <p>La retirada conserva el evento y su historial. Puede rechazarse si hay reservas futuras confirmadas; no cancela reservas.</p> :
          <p>La cancelación es irreversible: cancela las reservas confirmadas y devuelve los créditos históricos consumidos cuando corresponda. No cambia automáticamente el estado de publicación.</p>}
        <div className={shared.actions}><button ref={dismiss} type="button" className={shared.secondary} disabled={pending} onClick={() => setAction(null)}>Volver</button>
          <button type="button" className={shared.button} disabled={pending || dirty} onClick={execute}>{pending ? "Procesando…" : action === "publish" ? "Confirmar publicación" : action === "withdraw" ? "Confirmar retirada" : "Confirmar cancelación"}</button></div>
      </section>}
  </section>;
}
