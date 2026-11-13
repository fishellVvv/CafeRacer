import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate, useParams } from "react-router";
import EstablishmentNavigation from "../EstablishmentNavigation/EstablishmentNavigation.jsx";
import ManagedActivityGallery from "../ManagedActivityGallery/ManagedActivityGallery.jsx";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { formatParkingTime } from "../../parking/dates.js";
import { rideDetailOptions, rideListOptions, ridesKey } from "../managedRides.js";
import RideForm from "./RideForm.jsx";
import EventActions from "../ManagedEventsPage/EventActions.jsx";
import RoutePoints from "../../routes/RoutePoints.jsx";
import shared from "../../workspace.module.css";

const statuses = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
export default function ManagedRidesPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Salidas del establecimiento" establishmentId={establecimientoId} accessLabel="a las salidas" showParkingLink={false}>
    {(actor, onAccessError) => <RidesPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function RidesPanel({ actor, establishmentId, onAccessError }) {
  const client = useQueryClient(), navigate = useNavigate(), [selected, setSelected] = useState(null), [editing, setEditing] = useState(false),
    [dirty, setDirty] = useState(false), [operationBusy, setBusy] = useState(false), [galleryLocked, setGalleryLocked] = useState(false), [actionsBlock, setActionsBlock] = useState(false), [message, setMessage] = useState(""), [destination, setDestination] = useState(null);
  const busy = operationBusy || galleryLocked;
  const list = useQuery(rideListOptions(actor.id, establishmentId));
  const detail = useQuery(rideDetailOptions(actor.id, establishmentId, selected && selected !== "new" ? selected : null));
  const denied = useParkingAccess(list.error || detail.error, onAccessError);
  const blocker = useBlocker(dirty || busy), stay = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy) return; const warn = ride => { ride.preventDefault(); ride.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  useEffect(() => { if (destination && !dirty && !busy) navigate(`/gestion/establecimientos/${destination}/salidas`); }, [destination, dirty, busy, navigate]);
  function select(id) { if (busy) return; if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return; setDirty(false); setSelected(id); setEditing(id === "new"); setMessage(""); }
  async function saved(result) {
    client.setQueryData([...ridesKey(actor.id, result.establishmentId), result.id], result);
    await Promise.all([client.invalidateQueries({ queryKey: ridesKey(actor.id, establishmentId), exact: true }),
      client.invalidateQueries({ queryKey: ["activities"] })]);
    if (result.establishmentId !== establishmentId) { await client.invalidateQueries({ queryKey: ridesKey(actor.id, result.establishmentId), exact: true }); setDirty(false); setDestination(result.establishmentId); return; }
    setDirty(false); setSelected(result.id); setEditing(false); setMessage("Salida guardada correctamente.");
  }
  return <div className={shared.workspace}>
    <EstablishmentNavigation establishmentId={establishmentId} activeSection="rides" />
    {blocker.state === "blocked" && <section role="alertdialog" aria-modal="true" aria-labelledby="rides-unsaved" className={shared.confirmation}>
      <h2 id="rides-unsaved">{galleryLocked ? "Operación de imágenes pendiente" : "Cambios sin guardar"}</h2><p>{galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button></section>}
    <p>Establecimiento <strong>{establishmentId}</strong> · Horarios de Europe/Madrid.</p>
    {message && <p role="status" className={shared.success}>{message}</p>}
    <section className={shared.panel}><h2 className={shared.subtitle}>Salidas</h2>
      {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending ? <p role="status">Cargando salidas…</p> : list.isError ? <>
        <p role="alert" className={shared.error}>No se han podido cargar las salidas.</p><button className={shared.secondary} onClick={() => list.refetch()}>Reintentar</button></> : <>
        <button className={shared.button} disabled={busy} onClick={() => select("new")}>Crear salida</button>
        {!list.data.length ? <p>No hay salidas en este establecimiento.</p> : <ul className={shared.users}>{list.data.map(ride => <li key={ride.id}>
          <div className={shared.userSummary}><h3>{ride.title}</h3><p>{statuses[ride.publicationStatus]}{ride.cancelled ? " · Cancelada" : ""} · {formatParkingTime(ride.startsAt)}</p></div>
          <button type="button" className={shared.secondary} disabled={busy} onClick={() => select(ride.id)}>Ver salida {ride.title}</button></li>)}</ul>}</>}
    </section>
    {selected === "new" && <RideForm key="new" actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onDirty={setDirty} onBusy={setBusy} onSaved={saved} onClose={() => select(null)} onRefresh={async () => { const result = await list.refetch(); await client.invalidateQueries({ queryKey: ["activities"] }); return result; }} />}
    {selected && selected !== "new" && (detail.isPending ? <p role="status">Cargando detalle…</p> : detail.isError && !detail.data ? <section className={shared.panel}>
      <p role="alert">{detail.error.status === 404 ? "La salida no está disponible en este establecimiento." : "No se ha podido cargar la salida."}</p><button className={shared.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></section> :
      <section className={shared.panel}><h2 className={shared.subtitle}>{detail.data.title}</h2>
        <p>{statuses[detail.data.publicationStatus]} · {detail.data.cancelled ? "Cancelada" : "No cancelada"}</p>
        {detail.data.description && <p>{detail.data.description}</p>}
        {detail.data.participationConditions && <p>Condiciones: {detail.data.participationConditions}</p>}
        <p>Punto de encuentro: {detail.data.meetingPoint}</p>
        <p>Inicio: {formatParkingTime(detail.data.startsAt)} · Fin: {formatParkingTime(detail.data.expectedEndAt)}</p>
        <p>Capacidad: {detail.data.capacity} · Plazas disponibles: {detail.data.availablePlaces} · Coste: {detail.data.creditCost} créditos</p>
        <p>Inscripción: {formatParkingTime(detail.data.registrationStartsAt)} — {formatParkingTime(detail.data.registrationEndsAt)}</p>
        <h3>Ruta: {detail.data.route.name}</h3><RoutePoints points={detail.data.route.points} />
        <fieldset disabled={galleryLocked} style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}>
        {!editing && <button className={shared.secondary} disabled={busy} onClick={() => setEditing(true)}>Editar salida</button>}
        <EventActions key={`actions-${selected}`} event={detail.data} kind="ride" actor={actor} establishmentId={establishmentId} dirty={dirty || editing} busy={busy}
          onBusy={setBusy} onGalleryBlock={setActionsBlock} onAccessError={onAccessError} onRefresh={() => detail.refetch()} />
        {editing && <RideForm key={selected} actor={actor} establishmentId={establishmentId} ride={detail.data} onAccessError={onAccessError} onDirty={setDirty} onBusy={setBusy} onSaved={saved} onClose={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setDirty(false); setEditing(false); } }} onRefresh={async target => {
          let result;
          if (target && target !== establishmentId) {
            try { result = { isSuccess: true, data: await client.fetchQuery(rideDetailOptions(actor.id, target, selected)) }; }
            catch { result = await detail.refetch(); }
          } else result = await detail.refetch();
          if (result.isSuccess) await Promise.all([client.invalidateQueries({ queryKey: ridesKey(actor.id, establishmentId), exact: true }),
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
