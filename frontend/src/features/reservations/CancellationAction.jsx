import { useEffect, useRef, useState } from "react";
import { useNotification } from "../../app/NotificationProvider/useNotification.js";
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { authJson, AuthRequestError, getCsrf } from "../auth/auth.js";
import { anonymousSession, replaceSession, sessionKey } from "../auth/session.js";
import { creditsKey } from "../credits.js";
import { parkingKey } from "../parking/parking.js";
import { isOwnReservation } from "../parking/reservations.js";
import { parseManagedReservation } from "../management/managedReservations.js";
import { formatParkingTime } from "../parking/dates.js";
import shared from "../workspace.module.css";
import AccountDialog from "../account/AccountDialog.jsx";
import styles from "./CancellationAction.module.css";

export default function CancellationAction({ reservation, actor, establishment, onAccessError, onInspect, readError = false, buttonStyles = shared, inlineReview = false, onBlockingChange, modalReview = false, onSuccess }) {
  const notify = useNotification();
  const client = useQueryClient(), busy = useRef(false), controller = useRef(null), opener = useRef(null), [mode, setMode] = useState("idle"),
    [reason, setReason] = useState(""), [message, setMessage] = useState(""), [invalid, setInvalid] = useState(false);
  const administrative = Boolean(establishment), key = ["private", "reservation-cancellation", actor.id, establishment ?? "own", reservation.id];
  const latest = useMutationState({ filters: { mutationKey: key, exact: true }, select: entry => ({ status: entry.state.status, uncertain: entry.state.error?.uncertain }) }).at(-1);
  const effective = mode === "idle" && (latest?.status === "pending" || latest?.uncertain) ? latest.status === "pending" ? "saving" : "uncertain" : mode;
  const mutation = useMutation({ mutationKey: key, meta: { private: true }, retry: false, gcTime: Infinity, mutationFn: async ({ signal, source, text }) => {
    let submitted = false;
    try {
      const csrfToken = await getCsrf({ signal }); signal.throwIfAborted();
      if (client.getQueryData(sessionKey) !== source) throw new DOMException("Session changed", "AbortError");
      submitted = true;
      const url = administrative ? `/api/v1/establishments/${establishment}/reservations/${reservation.id}/cancel` : `/api/v1/me/reservations/${reservation.id}/cancel`;
      const options = { method: "POST", signal, headers: { Accept: "application/json", "X-CSRF-Token": csrfToken } };
      if (administrative && text) { options.headers["Content-Type"] = "application/json"; options.body = JSON.stringify({ reason: text }); }
      const { status, data } = await authJson(url, options, { mutation: true }); signal.throwIfAborted();
      try { if (status !== 200 || (administrative ? !parseManagedReservation(data, true, reservation.id) : !isOwnReservation(data)) || data.id !== reservation.id || data.status !== "cancelled" || data.cancellationOrigin !== (administrative ? "administrative" : "user")) throw new Error(); }
      catch { throw new AuthRequestError(undefined, { uncertain: true }); }
      return data;
    } catch (error) { if (submitted && error.name === "AbortError") throw new AuthRequestError(undefined, { uncertain: true }); throw error; }
  } });
  const forget = () => client.getMutationCache().findAll({ mutationKey: key, exact: true }).forEach(item => client.getMutationCache().remove(item));
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["activities"] }),
    client.invalidateQueries({ queryKey: parkingKey(actor.id) }),
    client.invalidateQueries({ queryKey: creditsKey(actor.id) }),
    ...(administrative ? [client.invalidateQueries({ queryKey: ["private", "managed-reservations", actor.id, establishment] })] : []),
  ]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { onBlockingChange?.(["saving", "uncertain"].includes(effective)); }, [effective, onBlockingChange]);
  useEffect(() => { if (!["saving", "uncertain"].includes(effective)) return; const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [effective]);
  async function submit() {
    if (busy.current || effective !== "reviewing") return;
    if (administrative && reason && (!reason.trim() || reason.includes("\0"))) { setInvalid(true); return; }
    busy.current = true; onBlockingChange?.(true); setInvalid(false); setMode("saving"); setMessage("");
    const request = new AbortController(); controller.current = request; const source = client.getQueryData(sessionKey);
    const current = () => !request.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      await mutation.mutateAsync({ signal: request.signal, source, text: reason.trim() }); if (!current()) return;
      if (modalReview) {
        await refresh(); if (!current()) return;
        forget(); notify?.({ type: "success", message: "Reserva cancelada. El reintegro corresponde al consumo histórico, si lo hubo." }); onSuccess?.();
      } else {
        forget(); setMode("done"); notify?.({ type: "success", message: "Reserva cancelada. El reintegro corresponde al consumo histórico, si lo hubo." }); await refresh();
      }
    } catch (error) {
      if (!current()) return;
      if (error.status === 401) { await replaceSession(client, anonymousSession, { expected: source }); return; }
      if (error.status === 403 && administrative) { await onAccessError(403, source); return; }
      if (error.uncertain) { setMode("uncertain"); setMessage("El resultado es incierto. Comprueba el estado antes de decidir otra operación."); }
      else { forget(); setMode("rejected"); setMessage(error.status === 404 ? "La reserva no está disponible en este contexto." : error.status === 409 ? "La reserva ha cambiado o su plazo ha vencido. Comprueba su estado actual." : error.status === 403 ? "No tienes permiso para cancelar esta reserva." : "No se ha podido completar la solicitud. Comprueba el estado actual."); }
    } finally { busy.current = false; }
  }
  async function inspect() {
    if (busy.current) return; busy.current = true; const source = client.getQueryData(sessionKey);
    try {
      const result = await onInspect();
      if (client.getQueryData(sessionKey) !== source) return;
      if (!result.isSuccess) { setMessage("No se ha podido comprobar el estado. Vuelve a intentarlo."); return; }
      forget(); await refresh();
      setMode("checked"); setMessage(result.data.status === "cancelled" ? "La consulta muestra la reserva cancelada." : "La consulta muestra la reserva confirmada. Revisa sus condiciones antes de decidir.");
    } finally { busy.current = false; }
  }
  const allowed = !readError && reservation.status === "confirmed" && (administrative ? reservation.canCancelAdministratively : reservation.canCancel);
  function closeReview() { setMode("idle"); setReason(""); setInvalid(false); setMessage(""); }
  if (modalReview) return <section aria-label="Cancelación de reserva">
    {allowed && <button type="button" className={buttonStyles.destructive ?? buttonStyles.secondary} disabled={["saving", "uncertain"].includes(effective)} onClick={event => { opener.current = event.currentTarget; setMode("reviewing"); }}>Cancelar reserva</button>}
    {effective !== "idle" && effective !== "done" && <AccountDialog eyebrow="Gestión de establecimientos" title={`Cancelar reserva ${reservation.id.padStart(3, "0")}`} titleId="cancel-reservation-title" opener={opener}
      pending={["saving", "uncertain"].includes(effective)} onClose={closeReview}>
      {effective === "reviewing" && <div className={styles.review}>
        <p>¿Confirmas la cancelación de esta reserva? Esta acción es irreversible.</p>
        <p>{reservation.creditsSpent ? `Se reintegrarán ${reservation.creditsSpent} créditos del consumo histórico, si procede.` : "Reserva gratuita: no hay créditos que reintegrar."}</p>
        <div className={`${shared.field} ${styles.reason}`}><label htmlFor="cancel-reason">Motivo opcional</label><textarea id="cancel-reason" rows="3" value={reason} onChange={event => setReason(event.target.value)} aria-invalid={invalid} aria-describedby={invalid ? "cancel-reason-error" : undefined} />
          {invalid && <p id="cancel-reason-error" className={shared.fieldError}>Introduce un motivo no vacío o deja el campo vacío.</p>}</div>
        <div className={styles.actions}><button type="button" className={buttonStyles.secondary} onClick={closeReview}>Volver</button>
          <button type="button" className={buttonStyles.destructive ?? buttonStyles.button} onClick={submit}>Cancelar</button></div>
      </div>}
      {effective === "saving" && <p role="status">Cancelando la reserva…</p>}
      {message && <p role={effective === "checked" ? "status" : "alert"}>{message}</p>}
      {["uncertain", "rejected"].includes(effective) && <button type="button" className={buttonStyles.secondary} onClick={inspect}>Comprobar estado de la reserva</button>}
      {effective === "checked" && allowed && <button type="button" className={buttonStyles.secondary} onClick={() => { setMessage(""); setMode("reviewing"); }}>Revisar otra vez</button>}
    </AccountDialog>}
  </section>;
  return <section aria-label="Cancelación de reserva">
    {effective === "idle" && allowed && <button type="button" className={buttonStyles.destructive ?? buttonStyles.secondary} onClick={() => setMode("reviewing")}>Cancelar reserva</button>}
    {effective === "reviewing" && <section role={inlineReview ? "region" : "dialog"} aria-labelledby="cancel-review" className={shared.confirmation}>
      <h3 id="cancel-review">Confirmar cancelación</h3>
      <p>{reservation.resourceTitle ?? "Aparcamiento"} · {formatParkingTime(reservation.startsAt)} · Reserva {reservation.id}</p>
      {administrative && <p>Participante: {reservation.participant.name} {reservation.participant.lastName}. Plazo administrativo sujeto a comprobación del servidor.</p>}
      <p>{reservation.creditsSpent ? `Se reintegrarán ${reservation.creditsSpent} créditos del consumo histórico, si procede.` : "Reserva gratuita: no hay créditos que reintegrar."}</p>
      {administrative && <div className={shared.field}><label htmlFor="cancel-reason">Motivo opcional</label><input id="cancel-reason" value={reason} onChange={event => setReason(event.target.value)} aria-invalid={invalid} aria-describedby={invalid ? "cancel-reason-error" : undefined} />
        {invalid && <p id="cancel-reason-error" className={shared.fieldError}>Introduce un motivo no vacío o deja el campo vacío.</p>}</div>}
      <div className={shared.actions}><button type="button" className={buttonStyles.button} onClick={submit}>Confirmar cancelación</button>
        <button type="button" className={buttonStyles.secondary} onClick={() => { setMode("idle"); setReason(""); setInvalid(false); }}>Volver</button></div>
    </section>}
    {effective === "saving" && <p role="status">Cancelando la reserva…</p>}
    {message && <p role={effective === "done" || effective === "checked" ? "status" : "alert"}>{message}</p>}
    {["uncertain", "rejected"].includes(effective) && <button type="button" className={buttonStyles.secondary} onClick={inspect}>Comprobar estado de la reserva</button>}
    {effective === "checked" && allowed && <button type="button" className={buttonStyles.secondary} onClick={() => { setMessage(""); setMode("reviewing"); }}>Revisar otra vez</button>}
  </section>;
}
