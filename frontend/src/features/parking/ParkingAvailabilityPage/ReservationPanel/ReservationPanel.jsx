import { useEffect, useRef, useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthRequestError, getCsrf } from "../../../auth/auth.js";
import { sessionKey } from "../../../auth/session.js";
import { balanceOptions, creditsKey } from "../../../credits.js";
import { parkingKey } from "../../parking.js";
import { confirmParkingReservation, ownParkingReservationsOptions } from "../../reservations.js";
import { useParkingAccess } from "../../useParkingAccess.js";
import shared from "../../../workspace.module.css";
import styles from "../../parking.module.css";
import visual from "../ParkingAvailabilityPage.module.css";
import reservationStyle from "../../../activities/EventReservation.module.css";

const time = instant => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(new Date(instant));
const date = instant => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(instant));
const interval = block => `${date(block.startsAt)}   ${time(block.startsAt)} - ${date(block.startsAt) === date(block.endsAt) ? "" : `${date(block.endsAt)} `}${time(block.endsAt)}`;

export default function ReservationPanel({ actor, establishment, blocks, onAccessError, revision, availabilityPending }) {
  const client = useQueryClient(), busy = useRef(false), controller = useRef(null), message = useRef(null), confirmButton = useRef(null);
  const lastRevision = useRef(revision);
  const [selected, select] = useState(null), [localMode, setMode] = useState("idle"), [feedback, setFeedback] = useState(null);
  const [observedAt] = useState(Date.now);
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
  const duplicate = useQuery({ queryKey: [...parkingKey(actor.id), "duplicate", proposal?.block.id], meta: { private: true },
    enabled: mode === "reviewing" && Boolean(proposal), retry: false, staleTime: 0, gcTime: 0,
    queryFn: async ({ signal }) => {
      let pageNumber = 1;
      while (true) {
        const data = await ownParkingReservationsOptions(actor.id, pageNumber, 100).queryFn({ signal });
        if (data.items.some(row => row.resourceType === "parking" && row.resourceId === proposal.block.id && row.status === "confirmed")) return true;
        if (!data.pagination.hasNextPage) return false;
        pageNumber += 1;
      }
    },
  });
  const inspection = useQuery({ ...ownParkingReservationsOptions(actor.id, page), enabled: page !== null });
  const deniedBalance = useParkingAccess(balance.error, onAccessError), deniedInspection = useParkingAccess(inspection.error, onAccessError);
  const deniedDuplicate = useParkingAccess(duplicate.error, onAccessError);
  const insufficient = Boolean(proposal && balance.data && balance.data.balance < proposal.block.creditCost);
  const currentBlock = blocks.find(block => block.id === proposal?.block.id);
  const unavailable = !availabilityPending && (!currentBlock || !currentBlock.acceptingReservations || currentBlock.cancelled || currentBlock.availablePlaces === 0 || Date.parse(currentBlock.startsAt) <= observedAt);
  const blocked = insufficient || duplicate.isPending || duplicate.isFetching || duplicate.data || balance.isPending || balance.isFetching || availabilityPending || unavailable;
  const refreshAffected = () => Promise.all([
    client.invalidateQueries({ queryKey: [...parkingKey(actor.id), "availability"] }),
    client.invalidateQueries({ queryKey: creditsKey(actor.id) }),
  ]);
  const forget = () => client.getMutationCache().findAll({ mutationKey, exact: true }).forEach(entry => client.getMutationCache().remove(entry));
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (feedback || result) message.current?.focus(); }, [feedback, result]);
  useEffect(() => { if (mode === "reviewing") confirmButton.current?.focus(); }, [mode]);
  useEffect(() => {
    if (lastRevision.current === revision) return;
    lastRevision.current = revision;
    if (mode === "reviewing" && !busy.current) { select(null); setMode("idle"); }
  }, [revision, mode]);
  useEffect(() => {
    if (!["saving", "uncertain"].includes(mode)) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [mode]);
  async function send() {
    if (busy.current || mode !== "reviewing" || !proposal || blocked) return;
    busy.current = true; setMode("saving"); setFeedback(null);
    const request = new AbortController(); controller.current = request;
    const source = client.getQueryData(sessionKey), current = () => !request.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const reservation = await mutation.mutateAsync({ proposal, signal: request.signal, source });
      if (!current()) return;
      setResult({ reservation, venue: proposal.venue, establishmentId: proposal.block.establishmentId, cost: proposal.block.creditCost });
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
  if (deniedBalance || deniedInspection || deniedDuplicate) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.stack}>
    {blocks.length > 0 && <ul className={styles.blocks} aria-label="Bloques de aparcamiento disponibles">{blocks.map(block => {
      const selectedBlock = proposal?.block.id === block.id;
      const available = block.acceptingReservations && !block.cancelled && block.availablePlaces > 0;
      const status = block.cancelled ? "Cancelado" : observedAt >= Date.parse(block.endsAt) ? "Finalizado"
        : observedAt >= Date.parse(block.startsAt) ? "En curso" : block.availablePlaces === 0 ? "Completo" : !block.acceptingReservations ? "No admite nuevas reservas" : null;
      return <li className={`${visual.slot} ${selectedBlock ? visual.selected : ""} ${!available ? visual.unavailable : ""}`} key={block.id}>
        <h3 id={`parking-time-${block.id}`} className={visual.interval}>{interval(block)}</h3>
        <p id={`parking-places-${block.id}`} className={visual.slotState}>{block.availablePlaces}/{block.capacity} plazas disponibles{status && <> · <span>{status}</span></>}</p>
        <p id={`parking-cost-${block.id}`}>Coste: {block.creditCost} créditos</p>
        {available && <button className={visual.selectSlot} type="button" aria-label={`Seleccionar bloque ${block.id}`}
          aria-describedby={`parking-time-${block.id} parking-places-${block.id} parking-cost-${block.id}`} aria-pressed={selectedBlock}
          disabled={Boolean(proposal) && mode !== "reviewing" || result?.reservation.resourceId === block.id} onClick={() => {
            if (busy.current || (proposal && mode !== "reviewing")) return;
            select({ block: { ...block }, venue: establishment.tradeName }); setMode("reviewing"); setFeedback(null); setResult(null); setPage(null);
          }} />}
      </li>; })}</ul>}
    {(proposal || result) && <section className={visual.summary} aria-labelledby="reservation-review" aria-busy={mode === "saving"}>
      <h2 id="reservation-review" className={visual.summaryTitle}>{result ? "Resultado de la reserva" : "Resumen de la reserva"}</h2>
      {(proposal || result) && <div className={visual.summaryFacts}>
        <p>Establecimiento: <span className={reservationStyle.value}>{result ? (result.reservation.establishmentId === result.establishmentId ? result.venue : `Establecimiento ${result.reservation.establishmentId}`) : proposal.venue}</span></p>
        <p>Fecha y horario: <span className={reservationStyle.value}>{interval(result ? result.reservation : proposal.block)}</span></p>
        <p>Coste: <span className={reservationStyle.value}>{result ? result.cost : proposal.block.creditCost} créditos</span></p>
      {balance.isFetching || balance.isPending ? <p role="status">Consultando tus créditos…</p>
        : balance.isError ? <><p role="alert">No se ha podido actualizar tu saldo.</p>
          <button className={shared.secondary} onClick={() => balance.refetch()}>Actualizar créditos</button></>
          : <p>Saldo disponible: <span className={insufficient ? reservationStyle.insufficient : reservationStyle.value}>{balance.data.balance} créditos</span></p>}
      </div>}
      {mode === "reviewing" && (duplicate.isPending || duplicate.isFetching) && <p role="status">Comprobando tus reservas…</p>}
      {mode === "reviewing" && duplicate.isError && <><p role="alert">No se han podido comprobar tus reservas.</p><button className={shared.secondary} onClick={() => duplicate.refetch()}>Reintentar consulta</button></>}
      {mode === "reviewing" && duplicate.data && <p>Ya tienes una reserva confirmada para esta franja.</p>}
      {feedback && <p role="alert" tabIndex={-1} ref={message} className={shared.error}>{feedback}</p>}
      {mode === "reviewing" && <div className={`${shared.actions} ${visual.summaryActions}`}>
        <button ref={confirmButton} className={shared.button} type="button" disabled={blocked} onClick={send}>Confirmar reserva</button>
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
              <p>{interval(reservation)}</p>
              {reservation.status === "confirmed" && <button className={shared.secondary} type="button" onClick={() => {
                setResult({ reservation, venue: proposal.venue, establishmentId: proposal.block.establishmentId, cost: proposal.block.creditCost });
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
      {result && <div role="status" tabIndex={-1} ref={message} className={visual.result}>
        <h3>Reserva confirmada</h3>
        <p className={visual.reservationNumber}>Nº: {result.reservation.id.padStart(3, "0")}</p>
        <p>Estado: <span className={reservationStyle.value}>Confirmada</span></p>
        <p>Créditos consumidos: <span className={reservationStyle.value}>{result.reservation.creditsSpent}</span></p>
      </div>}
    </section>}
  </div>;
}
