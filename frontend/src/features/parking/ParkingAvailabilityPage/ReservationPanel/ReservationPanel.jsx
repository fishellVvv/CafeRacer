import { useEffect, useRef, useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { AuthRequestError, getCsrf } from "../../../auth/auth.js";
import { sessionKey } from "../../../auth/session.js";
import { balanceOptions, creditsKey } from "../../../credits.js";
import { parkingKey } from "../../parking.js";
import { confirmParkingReservation, ownParkingReservationsOptions } from "../../reservations.js";
import { formatParkingTime } from "../../dates.js";
import { useParkingAccess } from "../../useParkingAccess.js";
import ParkingBlock from "../../ParkingBlock/ParkingBlock.jsx";
import shared from "../../../workspace.module.css";
import styles from "../../parking.module.css";

export default function ReservationPanel({ actor, establishment, blocks, onAccessError }) {
  const client = useQueryClient(), busy = useRef(false), controller = useRef(null), message = useRef(null), confirmButton = useRef(null);
  const selectionButton = useRef(null);
  const [selected, select] = useState(null), [localMode, setMode] = useState("idle"), [feedback, setFeedback] = useState(null);
  const [result, setResult] = useState(null), [page, setPage] = useState(null);
  const mutationKey = [...parkingKey(actor.id), "confirmation"];
  const latest = useMutationState({ filters: { mutationKey, exact: true }, select: mutation => ({
    status: mutation.state.status, proposal: mutation.state.variables?.proposal, uncertain: mutation.state.error?.uncertain,
  }) }).at(-1);
  const unresolved = latest?.status === "pending" || latest?.uncertain ? latest.proposal : null;
  const proposal = selected ?? unresolved;
  const mode = localMode === "idle" && unresolved ? latest.status === "pending" ? "saving" : "uncertain" : localMode;
  const mutation = useMutation({ mutationKey, meta: { private: true }, gcTime: Infinity, retry: false,
    mutationFn: async ({ proposal: intent, signal, source }) => {
      let submitted = false;
      try {
        const csrfToken = await getCsrf({ signal });
        signal.throwIfAborted();
        if (client.getQueryData(sessionKey) !== source) throw new DOMException("Session changed", "AbortError");
        submitted = true;
        return await confirmParkingReservation(intent.block.id, { csrfToken, signal });
      } catch (error) {
        if (submitted && error.name === "AbortError") throw new AuthRequestError(undefined, { uncertain: true });
        throw error;
      }
    },
  });
  const balance = useQuery({ ...balanceOptions(actor.id), enabled: Boolean(proposal || result) });
  const inspection = useQuery({ ...ownParkingReservationsOptions(actor.id, page), enabled: page !== null });
  const deniedBalance = useParkingAccess(balance.error, onAccessError), deniedInspection = useParkingAccess(inspection.error, onAccessError);
  const refreshAffected = () => Promise.all([
    client.invalidateQueries({ queryKey: [...parkingKey(actor.id), "availability"] }),
    client.invalidateQueries({ queryKey: creditsKey(actor.id) }),
  ]);
  const forget = () => client.getMutationCache().findAll({ mutationKey, exact: true }).forEach(entry => client.getMutationCache().remove(entry));
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (feedback || result) message.current?.focus(); }, [feedback, result]);
  useEffect(() => { if (mode === "reviewing") confirmButton.current?.focus(); }, [mode]);
  useEffect(() => { if (mode === "idle") selectionButton.current?.focus(); }, [mode]);
  useEffect(() => {
    if (!["saving", "uncertain"].includes(mode)) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [mode]);
  async function send() {
    if (busy.current || mode !== "reviewing" || !proposal) return;
    busy.current = true; setMode("saving"); setFeedback(null);
    const request = new AbortController(); controller.current = request;
    const source = client.getQueryData(sessionKey), current = () => !request.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const reservation = await mutation.mutateAsync({ proposal, signal: request.signal, source });
      if (!current()) return;
      setResult({ reservation, venue: proposal.venue, establishmentId: proposal.block.establishmentId });
      select(null); setMode("confirmed"); forget(); void refreshAffected();
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      if (error.uncertain) {
        setMode("uncertain"); setFeedback("El resultado es incierto. La reserva podría haberse confirmado. No vuelvas a enviarla; comprueba tus reservas.");
        void refreshAffected();
      } else {
        forget(); setMode("rejected"); setFeedback(error.status === 409
          ? "No se puede confirmar: bloque completo o no disponible, reserva duplicada o saldo insuficiente. Consulta tus reservas y actualiza disponibilidad y créditos."
          : error.status === 404 ? "El bloque ya no está disponible. Actualiza la disponibilidad."
            : "No se ha podido preparar o confirmar la reserva. Revisa el estado actual antes de volver a seleccionarla.");
        void refreshAffected();
      }
    } finally { busy.current = false; }
  }
  function inspect() {
    if (inspection.isFetching) return;
    if (page === 1) void inspection.refetch(); else setPage(1);
    void refreshAffected();
  }
  if (deniedBalance || deniedInspection) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.stack}>
    {blocks.length > 0 && <ul className={styles.blocks} aria-label="Bloques de aparcamiento disponibles">{blocks.map(block =>
      <li className={shared.panel} key={block.id}><ParkingBlock block={block} />
        {block.acceptingReservations && !block.cancelled && block.availablePlaces > 0 && <button className={shared.button} type="button"
          disabled={Boolean(proposal) || result?.reservation.resourceId === block.id} onClick={event => {
            if (busy.current || proposal) return;
            selectionButton.current = event.currentTarget;
            select({ block: { ...block }, venue: establishment.tradeName }); setMode("reviewing"); setFeedback(null); setResult(null); setPage(null);
          }}>Seleccionar bloque {block.id}</button>}
      </li>)}</ul>}
    {(proposal || result) && <section className={shared.panel} aria-labelledby="reservation-review" aria-busy={mode === "saving"}>
      <h2 id="reservation-review" className={shared.subtitle}>{result ? "Resultado de la reserva" : "Revisión de la reserva"}</h2>
      {proposal && <>
        <p>{proposal.venue} · Bloque {proposal.block.id}</p>
        <p>{formatParkingTime(proposal.block.startsAt)} — {formatParkingTime(proposal.block.endsAt)} · Europe/Madrid</p>
        <p>Una plaza para {actor.name}. Coste consultado: {proposal.block.creditCost} créditos.</p>
        <p>El servidor volverá a comprobar disponibilidad, plazo y coste vigente al confirmar.</p>
      </>}
      {balance.isFetching || balance.isPending ? <p role="status">Consultando tus créditos…</p>
        : balance.isError ? <><p role="alert">No se ha podido actualizar tu saldo.</p>
          <button className={shared.secondary} onClick={() => balance.refetch()}>Actualizar créditos</button></>
          : <p>Saldo personal actual: {balance.data.balance} créditos.</p>}
      {feedback && <p role="alert" tabIndex={-1} ref={message} className={shared.error}>{feedback}</p>}
      {mode === "reviewing" && <div className={shared.actions}>
        <button ref={confirmButton} className={shared.button} type="button" onClick={send}>Confirmar una plaza</button>
        <button className={shared.secondary} type="button" onClick={() => { select(null); setMode("idle"); }}>Cancelar revisión</button>
      </div>}
      {mode === "saving" && <p role="status">Confirmando una plaza…</p>}
      {["uncertain", "rejected"].includes(mode) && <>
        {mode === "uncertain" && !feedback && <p role="alert" className={shared.error}>Hay una reserva cuyo resultado sigue siendo incierto. Comprueba el estado persistido antes de decidir otra operación.</p>}
        <button className={shared.secondary} type="button" disabled={inspection.isFetching} onClick={inspect}>Comprobar mis reservas</button>
        {mode === "uncertain" && <p>Esta operación no se reenviará. No abandones ni recargues la página antes de comprobar el estado.</p>}
        {mode === "rejected" && <button className={shared.secondary} type="button" onClick={() => {
          select(null); setMode("idle"); setFeedback(null); setPage(null); void refreshAffected();
        }}>Cerrar revisión y actualizar</button>}
      </>}
      {page !== null && <section aria-label="Comprobación de reservas propias">
        <p>Página {page} de tus reservas. Se muestran las coincidencias con el bloque {proposal?.block.id}.</p>
        {inspection.isFetching || inspection.isPending ? <p role="status">Consultando tus reservas…</p> : inspection.isError
          ? <><p role="alert">No se ha podido comprobar el estado persistido.</p><button className={shared.secondary} onClick={() => inspection.refetch()}>Reintentar consulta</button></>
          : <>
            {inspection.data.items.filter(row => row.resourceType === "parking" && row.resourceId === proposal?.block.id).map(reservation => <div className={styles.entry} key={reservation.id}>
              <p>Reserva {reservation.id}: {reservation.status === "confirmed" ? "Confirmada" : "Cancelada"}. Consumo histórico: {reservation.creditsSpent} créditos.</p>
              <p>{formatParkingTime(reservation.startsAt)} — {formatParkingTime(reservation.endsAt)}</p>
              {reservation.status === "confirmed" && <button className={shared.secondary} type="button" onClick={() => {
                setResult({ reservation, venue: proposal.venue, establishmentId: proposal.block.establishmentId });
                select(null); setMode("confirmed"); setFeedback(null); setPage(null); forget(); void refreshAffected();
              }}>Mostrar reserva localizada {reservation.id}</button>}
            </div>)}
            <p>La ausencia de coincidencias en esta página no demuestra que la operación fallara ni autoriza otro envío. Recorre las páginas o vuelve a comprobar el estado.</p>
            <div className={shared.actions}>
              <button className={shared.secondary} disabled={page === 1} onClick={() => setPage(page - 1)}>Página anterior</button>
              <button className={shared.secondary} disabled={!inspection.data.pagination.hasNextPage} onClick={() => setPage(page + 1)}>Página siguiente</button>
            </div>
          </>}
      </section>}
      {result && <div role="status" tabIndex={-1} ref={message}>
        <h3>Reserva confirmada · {result.reservation.id}</h3>
        <p>{result.reservation.establishmentId === result.establishmentId ? result.venue : `Establecimiento ${result.reservation.establishmentId}`} · Una plaza</p>
        <p>{formatParkingTime(result.reservation.startsAt)} — {formatParkingTime(result.reservation.endsAt)} · Europe/Madrid</p>
        <p>{result.reservation.creditsSpent ? `Créditos consumidos: ${result.reservation.creditsSpent}.` : "Sin consumo de créditos."}</p>
        <p><Link to="/cuenta/creditos">Consultar mis créditos y movimientos</Link></p>
      </div>}
    </section>}
  </div>;
}
