import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { AuthRequestError, getCsrf, loginPath } from "../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../auth/session.js";
import { useSession } from "../auth/useSession.js";
import { balanceOptions, creditsKey } from "../credits.js";
import { parkingKey } from "../parking/parking.js";
import { confirmEventReservation, confirmRideReservation } from "../parking/reservations.js";
import { formatDetailActivityTime } from "./activities.js";
import shared from "../workspace.module.css";
import dialogStyles from "../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import actionStyles from "../../styles/actionStates.module.css";
import styles from "./EventReservation.module.css";
import establishmentCard from "../establishments/EstablishmentsPage/EstablishmentCard/EstablishmentCard.module.css";

function ReservationDialog({ children, onDismiss, dismissible, trigger, title = "Revisión de la reserva" }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const opener = trigger.current;
    element.showModal();
    return () => { if (element.open) element.close(); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [trigger]);
  return <dialog ref={dialog} className={dialogStyles.dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (dismissible) onDismiss(); }}>
    <div className={dialogStyles.header}><h2 id={titleId} className={dialogStyles.title}>{title}</h2>
      {dismissible && <button type="button" className={`${dialogStyles.close} ${actionStyles.secondary}`} onClick={onDismiss}>Cerrar</button>}
    </div>
    <div className={dialogStyles.content}>{children}</div>
  </dialog>;
}

export default function EventReservation({ event, now, type = "event" }) {
  const ride = type === "ride";
  const session = useSession();
  const available = !event.cancelled && event.availablePlaces > 0 && Date.parse(event.registrationStartsAt) <= now && now < Date.parse(event.registrationEndsAt);
  return <section aria-label={ride ? "Reserva de la salida" : "Reserva del evento"}>
    {!available && <p>La inscripción no está disponible en este momento.</p>}
    {available && !session.known && <p role="status">Comprobando sesión…</p>}
    {available && session.known && !session.authenticated && <AnonymousReservation event={event} ride={ride} />}
    {session.authenticated && <Reservation key={`${session.data.user.id}:${event.id}`} event={event} actor={session.data.user} available={available} type={type} />}
  </section>;
}

function AnonymousReservation({ event, ride }) {
  const [open, setOpen] = useState(false), trigger = useRef(null), navigate = useNavigate();
  return <div>
    <button ref={trigger} type="button" className={shared.button} aria-haspopup="dialog" onClick={() => setOpen(true)}>Reservar una plaza</button>
    {open && <ReservationDialog title="Iniciar sesión para reservar" trigger={trigger} dismissible onDismiss={() => setOpen(false)}>
      <p>Necesitas iniciar sesión para reservar una plaza en esta actividad</p>
      <div className={`${shared.actions} ${styles.confirmActions}`}><button type="button" className={shared.button}
        onClick={() => navigate(loginPath(`/agenda/${ride ? "salidas" : "eventos"}/${event.id}`))}>Iniciar sesión</button></div>
    </ReservationDialog>}
  </div>;
}

function Reservation({ event, actor, available, type }) {
  const ride = type === "ride";
  const client = useQueryClient(), busy = useRef(false), controller = useRef(null), focus = useRef(null);
  const [mode, setMode] = useState("idle"), [feedback, setFeedback] = useState(""), [result, setResult] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const trigger = useRef(null);
  const mutationKey = ["private", `${type}-reservation`, actor.id, event.id];
  const latest = useMutationState({ filters: { mutationKey, exact: true }, select: entry => ({ status: entry.state.status, uncertain: entry.state.error?.uncertain }) }).at(-1);
  const effective = mode === "idle" && (latest?.status === "pending" || latest?.uncertain) ? latest.status === "pending" ? "saving" : "uncertain" : mode;
  const mutation = useMutation({ mutationKey, meta: { private: true }, gcTime: Infinity, retry: false, mutationFn: async ({ signal, source }) => {
    let submitted = false;
    try { const csrfToken = await getCsrf({ signal }); signal.throwIfAborted();
      if (client.getQueryData(sessionKey) !== source) throw new DOMException("Session changed", "AbortError");
      submitted = true; return await (ride ? confirmRideReservation : confirmEventReservation)(event.id, { csrfToken, signal });
    } catch (error) { if (submitted && error.name === "AbortError") throw new AuthRequestError(undefined, { uncertain: true }); throw error; }
  } });
  const balance = useQuery({ ...balanceOptions(actor.id), enabled: effective !== "idle" || Boolean(result) });
  const insufficientBalance = !balance.isError && balance.data != null && balance.data.balance < event.creditCost;
  const forget = () => client.getMutationCache().findAll({ mutationKey, exact: true }).forEach(entry => client.getMutationCache().remove(entry));
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["activities"] }), client.invalidateQueries({ queryKey: creditsKey(actor.id) }),
    client.invalidateQueries({ queryKey: [...parkingKey(actor.id), "own-reservations"] })]);
  const queryStatus = balance.error?.status;
  useEffect(() => {
    if (queryStatus === 401) void replaceSession(client, anonymousSession, { expected: client.getQueryData(sessionKey) });
  }, [client, queryStatus]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (feedback || result) focus.current?.focus(); }, [feedback, result]);
  useEffect(() => { if (!["saving", "uncertain"].includes(effective)) return; const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [effective]);
  async function send() {
    if (busy.current || effective !== "reviewing" || insufficientBalance) return; busy.current = true; setMode("saving"); setFeedback("");
    const request = new AbortController(); controller.current = request; const source = client.getQueryData(sessionKey);
    const current = () => !request.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const reservation = await mutation.mutateAsync({ signal: request.signal, source }); if (!current()) return;
      setResult(reservation); setMode("confirmed"); forget(); void refresh();
    } catch (error) {
      if (!current()) return;
      if (error.status === 401) { await replaceSession(client, anonymousSession, { expected: source }); return; }
      if (error.uncertain) { setMode("uncertain"); setFeedback("El resultado es incierto. La reserva podría haberse confirmado; comprueba tus reservas antes de decidir."); }
      else {
        forget(); setMode("rejected");
        if (error.status === 403) {
          try { await refreshSession(client, { signal: request.signal }); } catch { /* Keep the public event visible if the session cannot be refreshed. */ }
          if (!request.signal.aborted) setFeedback(ride ? "No se puede confirmar. Comprueba que tu cuenta y membresía estén activas." : "No se puede confirmar. Comprueba tu sesión y, si el evento es exclusivo, tu membresía activa.");
        } else setFeedback(error.status === 409 ? "No se puede confirmar: inscripción cerrada, plazas agotadas, reserva duplicada o saldo insuficiente." :
          error.status === 404 ? (ride ? "La salida ya no está disponible." : "El evento ya no está disponible.") : "No se ha podido confirmar la reserva. Consulta el estado actual.");
      }
      void refresh();
    } finally { busy.current = false; }
  }
  function dismiss() {
    if (result) setDismissed(true);
    else { setMode("idle"); setFeedback(""); }
  }
  const review = <>
      {!result && <><p><span className={styles.value}>{event.title}</span> · <span className={styles.value}>{formatDetailActivityTime(event.startsAt)} — {formatDetailActivityTime(event.expectedEndAt)}</span></p>
        <p>Una plaza para <span className={styles.value}>{actor.name}</span>. Coste consultado: <span className={styles.value}>{event.creditCost} créditos</span>.</p>
        <p>{ride ? "La participación requiere una cuenta y membresía activa, incluso si la salida es gratuita." : event.accessMode === "active_members" ? "Para reservar este evento necesitas una cuenta y membresía activa." : "Para reservar este evento necesitas una cuenta activa; no se requiere membresía."}</p>
        <p>Las plazas indicadas no garantizan una reserva.</p></>}
      {balance.isPending || balance.isFetching ? <p role="status">Consultando tus créditos…</p> : balance.isError ? <p>No se ha podido consultar el saldo.</p> : <p>Saldo personal actual: <span className={insufficientBalance ? styles.insufficient : styles.value}>{balance.data.balance} créditos</span>.</p>}
      {feedback && <p role="alert" tabIndex={-1} ref={focus} className={shared.error}>{feedback}</p>}
      {effective === "uncertain" && !feedback && <p role="alert" className={shared.error}>El resultado de la reserva sigue siendo incierto. Comprueba tus reservas antes de decidir.</p>}
      {effective === "reviewing" && <div className={`${shared.actions} ${styles.confirmActions}`}><button type="button" className={shared.button} disabled={insufficientBalance} onClick={send}>Confirmar una plaza</button></div>}
      {effective === "saving" && <p role="status">Confirmando una plaza…</p>}
      {["uncertain", "rejected"].includes(effective) && <div className={`${styles.rightAligned} ${styles.confirmActions}`}><Link className={establishmentCard.link} to="/cuenta/reservas">Comprobar mis reservas</Link></div>}
      {result && <div role="status" tabIndex={-1} ref={focus}><h3>Reserva confirmada</h3><p>Nº: {result.id.padStart(3, "0")}</p><p>{result.resourceTitle} · Una plaza · Confirmada</p>
        <p>Créditos consumidos: {result.creditsSpent}.</p><p className={styles.rightAligned}><Link className={establishmentCard.link} to="/cuenta/creditos">Consultar mis créditos y movimientos</Link></p></div>}
  </>;
  return <div>
    <button ref={trigger} type="button" className={shared.button} aria-haspopup="dialog"
      hidden={!available && !result && effective === "idle"}
      onClick={() => { setDismissed(false); if (!result) setMode("reviewing"); }}>{result ? "Ver resultado de la reserva" : "Reservar una plaza"}</button>
    {!dismissed && (effective !== "idle" || result) && <ReservationDialog trigger={trigger} onDismiss={dismiss}
      dismissible={!['saving', 'uncertain'].includes(effective)}>{review}</ReservationDialog>}
  </div>;
}
