import { useEffect, useRef, useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { AuthRequestError, getCsrf, loginPath } from "../auth/auth.js";
import { anonymousSession, refreshSession, replaceSession, sessionKey } from "../auth/session.js";
import { useSession } from "../auth/useSession.js";
import { balanceOptions, creditsKey } from "../credits.js";
import { parkingKey } from "../parking/parking.js";
import { confirmEventReservation, confirmRideReservation, ownParkingReservationsOptions } from "../parking/reservations.js";
import { formatActivityTime } from "./activities.js";
import shared from "../workspace.module.css";

export default function EventReservation({ event, now, type = "event" }) {
  const ride = type === "ride";
  const session = useSession();
  const available = !event.cancelled && event.availablePlaces > 0 && Date.parse(event.registrationStartsAt) <= now && now < Date.parse(event.registrationEndsAt);
  return <section aria-label={ride ? "Reserva de la salida" : "Reserva del evento"}>
    {!ride && event.accessMode === "active_members" && <p>Para reservar este evento necesitas una membresía activa.</p>}
    <p>Las plazas indicadas no garantizan una reserva; el servidor comprobará todas las condiciones.</p>
    {!available && <p>La inscripción no está disponible en este momento.</p>}
    {available && !session.known && <p role="status">Comprobando sesión…</p>}
    {available && session.known && !session.authenticated && <p><Link to={loginPath(`/agenda/${ride ? "salidas" : "eventos"}/${event.id}`)}>Iniciar sesión para reservar</Link></p>}
    {session.authenticated && <Reservation key={`${session.data.user.id}:${event.id}`} event={event} actor={session.data.user} available={available} type={type} />}
  </section>;
}

function Reservation({ event, actor, available, type }) {
  const ride = type === "ride";
  const client = useQueryClient(), busy = useRef(false), controller = useRef(null), focus = useRef(null);
  const [mode, setMode] = useState("idle"), [feedback, setFeedback] = useState(""), [result, setResult] = useState(null), [page, setPage] = useState(null);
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
  const inspection = useQuery({ ...ownParkingReservationsOptions(actor.id, page), enabled: page !== null });
  const forget = () => client.getMutationCache().findAll({ mutationKey, exact: true }).forEach(entry => client.getMutationCache().remove(entry));
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["activities"] }), client.invalidateQueries({ queryKey: creditsKey(actor.id) }),
    client.invalidateQueries({ queryKey: [...parkingKey(actor.id), "own-reservations"] })]);
  const queryStatus = balance.error?.status ?? inspection.error?.status;
  useEffect(() => {
    if (queryStatus === 401) void replaceSession(client, anonymousSession, { expected: client.getQueryData(sessionKey) });
  }, [client, queryStatus]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (feedback || result) focus.current?.focus(); }, [feedback, result]);
  useEffect(() => { if (!["saving", "uncertain"].includes(effective)) return; const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [effective]);
  async function send() {
    if (busy.current || effective !== "reviewing") return; busy.current = true; setMode("saving"); setFeedback("");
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
  function inspect() { if (inspection.isFetching) return; if (page === 1) void inspection.refetch(); else setPage(1); void refresh(); }
  return <div>
    {effective === "idle" && available && !result && <button type="button" className={shared.button} onClick={() => setMode("reviewing")}>Reservar una plaza</button>}
    {(effective !== "idle" || result) && <section className={shared.panel} aria-busy={effective === "saving"}>
      <h3>{result ? "Resultado de la reserva" : "Revisión de la reserva"}</h3>
      {!result && <><p>{event.title} · {formatActivityTime(event.startsAt)} — {formatActivityTime(event.expectedEndAt)}</p>
        <p>Una plaza para {actor.name}. Coste consultado: {event.creditCost} créditos.</p><p>El servidor comprobará el plazo, la disponibilidad y el coste al confirmar.</p></>}
      {balance.isPending || balance.isFetching ? <p role="status">Consultando tus créditos…</p> : balance.isError ? <p>No se ha podido consultar el saldo.</p> : <p>Saldo personal actual: {balance.data.balance} créditos.</p>}
      {feedback && <p role="alert" tabIndex={-1} ref={focus} className={shared.error}>{feedback}</p>}
      {effective === "uncertain" && !feedback && <p role="alert" className={shared.error}>El resultado de la reserva sigue siendo incierto. Comprueba tus reservas antes de decidir.</p>}
      {effective === "reviewing" && <div className={shared.actions}><button type="button" className={shared.button} onClick={send}>Confirmar una plaza</button>
        <button type="button" className={shared.secondary} onClick={() => setMode("idle")}>Cancelar revisión</button></div>}
      {effective === "saving" && <p role="status">Confirmando una plaza…</p>}
      {["uncertain", "rejected"].includes(effective) && <><button type="button" className={shared.secondary} disabled={inspection.isFetching} onClick={inspect}>Comprobar mis reservas</button>
        {effective === "rejected" && <button type="button" className={shared.secondary} onClick={() => { setMode("idle"); setFeedback(""); setPage(null); void refresh(); }}>Cerrar revisión</button>}</>}
      {page !== null && <section aria-label="Comprobación de reservas propias"><p>Página {page} de tus reservas.</p>
        {inspection.isPending || inspection.isFetching ? <p role="status">Consultando tus reservas…</p> : inspection.isError ? <><p role="alert">No se ha podido comprobar el estado persistido.</p><button type="button" onClick={() => inspection.refetch()}>Reintentar consulta</button></> : <>
          {inspection.data.items.filter(row => row.resourceType === type && row.resourceId === event.id).map(row => <div key={row.id}><p>Reserva {row.id}: {row.status === "confirmed" ? "Confirmada" : "Cancelada"}. Consumo histórico: {row.creditsSpent} créditos.</p>
            {row.status === "confirmed" && <button type="button" className={shared.secondary} onClick={() => { setResult(row); setMode("confirmed"); setFeedback(""); setPage(null); forget(); void refresh(); }}>Mostrar reserva localizada {row.id}</button>}</div>)}
          <p>La ausencia de coincidencias en esta página no demuestra que la operación fallara. Recorre las páginas o vuelve a comprobar el estado.</p>
          <div className={shared.actions}><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Página anterior</button>
            <button type="button" disabled={!inspection.data.pagination.hasNextPage} onClick={() => setPage(page + 1)}>Página siguiente</button></div></>}
      </section>}
      {result && <div role="status" tabIndex={-1} ref={focus}><h3>Reserva confirmada · {result.id}</h3><p>{result.resourceTitle} · Una plaza · Confirmada</p>
        <p>Créditos consumidos: {result.creditsSpent}.</p><p><Link to="/cuenta/creditos">Consultar mis créditos y movimientos</Link></p></div>}
    </section>}
  </div>;
}
