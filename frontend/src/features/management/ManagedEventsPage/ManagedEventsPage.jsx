import GalleryNavigationWarning from "../../../components/ManagedImageGallery/GalleryNavigationWarning.jsx";
import workbench from "../workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate, useParams } from "react-router";
import ManagedActivityGallery from "../ManagedActivityGallery/ManagedActivityGallery.jsx";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { formatCompactTime } from "../../parking/dates.js";
import { eventDetailOptions, eventListOptions, eventsKey } from "../managedEvents.js";
import EventForm from "./EventForm.jsx";
import shared from "../../workspace.module.css";
import AccountDialog from "../../account/AccountDialog.jsx";
import summary from "../../account/AccountSummaryPage/AccountSummaryPage.module.css";
import dashboard from "../../admin/AdminDashboardPage/AdminDashboardPage.module.css";
import ActivityFilters from "../ActivityFilters.jsx";
import ActivityPagination from "../ActivityPagination.jsx";
import detailStyles from "../ActivityDetails.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const statuses = { unpublished: "No publicado", published: "Publicado", withdrawn: "Retirado" };
export default function ManagedEventsPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Eventos del establecimiento" establishmentId={establecimientoId} accessLabel="a los eventos" showParkingLink={false}>
    {(actor, onAccessError) => <EventsPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function EventsPanel({ actor, establishmentId, onAccessError }) {
  const client = useQueryClient(), navigate = useNavigate(), [selected, setSelected] = useState(null),
    [dirty, setDirty] = useState(false), [operationBusy, setBusy] = useState(false), [galleryLocked, setGalleryLocked] = useState(false), [destination, setDestination] = useState(null), [formGuard, setFormGuard] = useState(false);
  const busy = operationBusy || galleryLocked;
  const [canSave, setCanSave] = useState(false), notify = useNotification();
  const [page, setPage] = useState(1), [filters, setFilters] = useState({ name: "", status: "", period: "" });
  const list = useQuery(eventListOptions(actor.id, establishmentId, page, filters));
  const detail = useQuery(eventDetailOptions(actor.id, establishmentId, selected && selected !== "new" ? selected : null));
  const denied = useParkingAccess(list.error || detail.error, onAccessError);
  const blocker = useBlocker(dirty || busy || formGuard), stay = useRef(null), opener = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy && !formGuard) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy, formGuard]);
  useEffect(() => { if (destination && !dirty && !busy && !formGuard) navigate(`/gestion/establecimientos/${destination}/eventos`); }, [destination, dirty, busy, formGuard, navigate]);
  function select(id) { if (busy || formGuard) return; if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return; setDirty(false); setCanSave(false); setSelected(id); }
  async function saved(result) {
    client.setQueryData([...eventsKey(actor.id, result.establishmentId), result.id], result);
    await Promise.all([client.invalidateQueries({ queryKey: eventsKey(actor.id, establishmentId) }),
      client.invalidateQueries({ queryKey: ["activities"] })]);
    if (result.establishmentId !== establishmentId) { await client.invalidateQueries({ queryKey: eventsKey(actor.id, result.establishmentId) }); setDirty(false); setFormGuard(false); setSelected(null); setDestination(result.establishmentId); notify?.({ message: "Evento guardado correctamente.", type: "success" }); return; }
    setDirty(false); if (selected === "new") setSelected(result.id); else setSelected(null);
    notify?.({ message: "Evento guardado correctamente.", type: "success" });
  }
  const blockedDialog = blocker.state === "blocked" && <GalleryNavigationWarning><section role="alertdialog" aria-labelledby="events-unsaved" className={shared.confirmation}>
      <h2 id="events-unsaved">{galleryLocked ? "Operación de imágenes pendiente" : formGuard ? "Operación pendiente" : "Cambios sin guardar"}</h2><p>{galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : formGuard ? "Comprueba el resultado antes de salir." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stay} type="button" className={workbench.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={workbench.button} disabled={busy || formGuard} onClick={() => blocker.proceed()}>Descartar y salir</button></section></GalleryNavigationWarning>;
  return <div className={shared.stack}>
    {!selected && blockedDialog}
    <section className={workbench.panel}>
      <ActivityFilters filters={filters} onChange={value => { setPage(1); setFilters(value); }} kind="evento" create={<button className={workbench.button} disabled={busy || formGuard} onClick={click => { opener.current = click.currentTarget; select("new"); }}>Crear nuevo</button>} />
      {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending ? <p role="status">Cargando eventos…</p> : list.isError ? <>
        <p role="alert" className={shared.error}>No se han podido cargar los eventos.</p><button className={workbench.secondary} onClick={() => list.refetch()}>Reintentar</button></> : <>
        {!list.data.items.length ? <p>{Object.values(filters).some(value => value.trim()) ? "No hay resultados para estos filtros." : page === 1 ? "No hay eventos en este establecimiento." : "No hay eventos en esta página."}</p> : <ul className={workbench.list}>{list.data.items.map(event => <li key={event.id}>
          <button type="button" className={workbench.activityRow} aria-label={`Ver evento ${event.title}, ID ${event.id}, ${statuses[event.publicationStatus]}, ${event.cancelled ? "cancelado" : "no cancelado"}, ${formatCompactTime(event.startsAt)}`} disabled={busy || formGuard} onClick={click => { opener.current = click.currentTarget; select(event.id); }}><span>{event.title}</span><span className={dashboard.secondary}>ID {event.id}</span><span className={summary.reservationStatus}>{statuses[event.publicationStatus]} · {event.cancelled ? "Cancelado" : "No cancelado"}</span><time dateTime={event.startsAt}>{formatCompactTime(event.startsAt)}</time></button></li>)}</ul>}
        <ActivityPagination page={page} onChange={setPage} query={list} label="Paginación de eventos" /></>}
    </section>
    {selected === "new" && <AccountDialog eyebrow="Gestión de establecimientos" title="Crear evento" titleId="managed-event-create-title" opener={opener} pending={busy || formGuard} onClose={() => select(null)} wide="large">
      {blockedDialog}
      <section className={workbench.panel}>
        <EventForm inline management key="new" actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onDirty={setDirty} onCanSave={setCanSave} onBusy={setBusy} onCloseGuard={setFormGuard} onSaved={saved} onClose={() => select(null)} onRefresh={async () => { const result = await list.refetch(); await client.invalidateQueries({ queryKey: ["activities"] }); return result; }} />
        <div className={detailStyles.footer}><button type="submit" form="event-edit-form" className={workbench.button} disabled={busy || formGuard || !canSave}>{operationBusy ? "Guardando…" : "Guardar"}</button></div>
      </section>
    </AccountDialog>}
    {selected && selected !== "new" && <AccountDialog eyebrow="Gestión de establecimientos" title="Editar evento" titleId="managed-event-title" opener={opener} pending={busy || formGuard} onClose={() => select(null)} wide="large">
      {blockedDialog}
      {detail.isPending ? <p role="status">Cargando detalle…</p> : detail.isError && !detail.data ? <section className={workbench.panel}>
      <p role="alert">{detail.error.status === 404 ? "El evento no está disponible en este establecimiento." : "No se ha podido cargar el evento."}</p><button className={workbench.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></section> :
      <section className={workbench.panel}>
        <EventForm inline management key={`form-${selected}`} actor={actor} establishmentId={establishmentId} event={detail.data} onAccessError={onAccessError} onDirty={setDirty} onCanSave={setCanSave} onBusy={setBusy} onCloseGuard={setFormGuard} onSaved={saved} onClose={() => select(null)} onRefresh={async target => {
          let result;
          if (target && target !== establishmentId) {
            try { result = { isSuccess: true, data: await client.fetchQuery(eventDetailOptions(actor.id, target, selected)) }; }
            catch { result = await detail.refetch(); }
          } else result = await detail.refetch();
          if (result.isSuccess) await Promise.all([client.invalidateQueries({ queryKey: eventsKey(actor.id, establishmentId) }),
            client.invalidateQueries({ queryKey: ["activities"] })]);
          return result;
        }} />
        <div className={detailStyles.footer}><ManagedActivityGallery directEditor key={selected} actor={actor} activity={detail.data} establishmentId={establishmentId}
          unavailable={detail.isError && detail.error.status === 404} disabled={operationBusy || formGuard}
          onLockChange={setGalleryLocked} onAccessError={onAccessError} />
          <button type="submit" form="event-edit-form" className={workbench.button} disabled={busy || formGuard || !canSave}>{operationBusy ? "Guardando…" : "Guardar"}</button>
        </div>
      </section>}
    </AccountDialog>}
  </div>;
}
