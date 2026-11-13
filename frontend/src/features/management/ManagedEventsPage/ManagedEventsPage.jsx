import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate, useParams } from "react-router";
import EstablishmentNavigation from "../EstablishmentNavigation/EstablishmentNavigation.jsx";
import ManagedActivityGallery from "../ManagedActivityGallery/ManagedActivityGallery.jsx";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { formatParkingTime } from "../../parking/dates.js";
import { eventDetailOptions, eventListOptions, eventsKey } from "../managedEvents.js";
import EventForm from "./EventForm.jsx";
import EventActions from "./EventActions.jsx";
import shared from "../../workspace.module.css";

const statuses = { unpublished: "No publicado", published: "Publicado", withdrawn: "Retirado" };
const modes = { informational: "Informativo", registered_users: "Reservable para usuarios", active_members: "Exclusivo para socios" };
export default function ManagedEventsPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Eventos del establecimiento" establishmentId={establecimientoId} accessLabel="a los eventos" showParkingLink={false}>
    {(actor, onAccessError) => <EventsPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function EventsPanel({ actor, establishmentId, onAccessError }) {
  const client = useQueryClient(), navigate = useNavigate(), [selected, setSelected] = useState(null), [editing, setEditing] = useState(false),
    [dirty, setDirty] = useState(false), [operationBusy, setBusy] = useState(false), [galleryLocked, setGalleryLocked] = useState(false), [actionsBlock, setActionsBlock] = useState(false), [message, setMessage] = useState(""), [destination, setDestination] = useState(null);
  const busy = operationBusy || galleryLocked;
  const list = useQuery(eventListOptions(actor.id, establishmentId));
  const detail = useQuery(eventDetailOptions(actor.id, establishmentId, selected && selected !== "new" ? selected : null));
  const denied = useParkingAccess(list.error || detail.error, onAccessError);
  const blocker = useBlocker(dirty || busy), stay = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  useEffect(() => { if (destination && !dirty && !busy) navigate(`/gestion/establecimientos/${destination}/eventos`); }, [destination, dirty, busy, navigate]);
  function select(id) { if (busy) return; if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return; setDirty(false); setSelected(id); setEditing(id === "new"); setMessage(""); }
  async function saved(result) {
    client.setQueryData([...eventsKey(actor.id, result.establishmentId), result.id], result);
    await Promise.all([client.invalidateQueries({ queryKey: eventsKey(actor.id, establishmentId), exact: true }),
      client.invalidateQueries({ queryKey: ["activities"] })]);
    if (result.establishmentId !== establishmentId) { await client.invalidateQueries({ queryKey: eventsKey(actor.id, result.establishmentId), exact: true }); setDirty(false); setDestination(result.establishmentId); return; }
    setDirty(false); setSelected(result.id); setEditing(false); setMessage("Evento guardado correctamente.");
  }
  return <div className={shared.workspace}>
    <EstablishmentNavigation establishmentId={establishmentId} activeSection="events" />
    {blocker.state === "blocked" && <section role="alertdialog" aria-modal="true" aria-labelledby="events-unsaved" className={shared.confirmation}>
      <h2 id="events-unsaved">{galleryLocked ? "Operación de imágenes pendiente" : "Cambios sin guardar"}</h2><p>{galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button></section>}
    <p>Establecimiento <strong>{establishmentId}</strong> · Horarios de Europe/Madrid.</p>
    {message && <p role="status" className={shared.success}>{message}</p>}
    <section className={shared.panel}><h2 className={shared.subtitle}>Eventos</h2>
      {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending ? <p role="status">Cargando eventos…</p> : list.isError ? <>
        <p role="alert" className={shared.error}>No se han podido cargar los eventos.</p><button className={shared.secondary} onClick={() => list.refetch()}>Reintentar</button></> : <>
        <button className={shared.button} disabled={busy} onClick={() => select("new")}>Crear evento</button>
        {!list.data.length ? <p>No hay eventos en este establecimiento.</p> : <ul className={shared.users}>{list.data.map(event => <li key={event.id}>
          <div className={shared.userSummary}><h3>{event.title}</h3><p>{statuses[event.publicationStatus]}{event.cancelled ? " · Cancelado" : ""} · {formatParkingTime(event.startsAt)}</p></div>
          <button type="button" className={shared.secondary} disabled={busy} onClick={() => select(event.id)}>Ver evento {event.title}</button></li>)}</ul>}</>}
    </section>
    {selected === "new" && <EventForm key="new" actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onDirty={setDirty} onBusy={setBusy} onSaved={saved} onClose={() => select(null)} onRefresh={async () => { const result = await list.refetch(); await client.invalidateQueries({ queryKey: ["activities"] }); return result; }} />}
    {selected && selected !== "new" && (detail.isPending ? <p role="status">Cargando detalle…</p> : detail.isError && !detail.data ? <section className={shared.panel}>
      <p role="alert">{detail.error.status === 404 ? "El evento no está disponible en este establecimiento." : "No se ha podido cargar el evento."}</p><button className={shared.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></section> :
      <section className={shared.panel}><h2 className={shared.subtitle}>{detail.data.title}</h2>
        <p>{statuses[detail.data.publicationStatus]} · {detail.data.cancelled ? "Cancelado" : "No cancelado"} · {modes[detail.data.accessMode]}</p>
        <p>{detail.data.description}</p><p>Inicio: {formatParkingTime(detail.data.startsAt)} · Fin: {formatParkingTime(detail.data.expectedEndAt)}</p>
        {detail.data.accessMode !== "informational" && <><p>Capacidad: {detail.data.capacity} · Plazas disponibles: {detail.data.availablePlaces} · Coste: {detail.data.creditCost} créditos</p>
          <p>Inscripción: {formatParkingTime(detail.data.registrationStartsAt)} — {formatParkingTime(detail.data.registrationEndsAt)}</p></>}
        <fieldset disabled={galleryLocked} style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}>
        {!editing && <button className={shared.secondary} disabled={busy} onClick={() => setEditing(true)}>Editar evento</button>}
        <EventActions key={`actions-${selected}`} event={detail.data} actor={actor} establishmentId={establishmentId} dirty={dirty || editing} busy={busy}
          onBusy={setBusy} onGalleryBlock={setActionsBlock} onAccessError={onAccessError} onRefresh={() => detail.refetch()} />
        {editing && <EventForm key={selected} actor={actor} establishmentId={establishmentId} event={detail.data} onAccessError={onAccessError} onDirty={setDirty} onBusy={setBusy} onSaved={saved} onClose={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setDirty(false); setEditing(false); } }} onRefresh={async target => {
          let result;
          if (target && target !== establishmentId) {
            try { result = { isSuccess: true, data: await client.fetchQuery(eventDetailOptions(actor.id, target, selected)) }; }
            catch { result = await detail.refetch(); }
          } else result = await detail.refetch();
          if (result.isSuccess) await Promise.all([client.invalidateQueries({ queryKey: eventsKey(actor.id, establishmentId), exact: true }),
            client.invalidateQueries({ queryKey: ["activities"] })]);
          return result;
        }} />}
        </fieldset>
        <ManagedActivityGallery key={selected} actor={actor} activity={detail.data} establishmentId={establishmentId}
          unavailable={detail.isError && detail.error.status === 404} disabled={editing || operationBusy || actionsBlock}
          onLockChange={setGalleryLocked} onAccessError={onAccessError} />
      </section>)}
  </div>;
}
