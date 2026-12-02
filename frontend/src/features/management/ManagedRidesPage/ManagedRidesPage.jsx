import GalleryNavigationWarning from "../../../components/ManagedImageGallery/GalleryNavigationWarning.jsx";
import workbench from "../workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate, useParams } from "react-router";
import ManagedActivityGallery from "../ManagedActivityGallery/ManagedActivityGallery.jsx";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { formatCompactTime } from "../../parking/dates.js";
import { rideDetailOptions, rideListOptions, ridesKey } from "../managedRides.js";
import RideForm from "./RideForm.jsx";
import RideRouteItinerary from "./RideRouteItinerary.jsx";
import shared from "../../workspace.module.css";
import summary from "../../account/AccountSummaryPage/AccountSummaryPage.module.css";
import dashboard from "../../admin/AdminDashboardPage/AdminDashboardPage.module.css";
import ActivityFilters from "../ActivityFilters.jsx";
import ActivityPagination from "../ActivityPagination.jsx";
import detailStyles from "../ActivityDetails.module.css";
import AccountDialog from "../../account/AccountDialog.jsx";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const statuses = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
export default function ManagedRidesPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Salidas del establecimiento" establishmentId={establecimientoId} accessLabel="a las salidas" showParkingLink={false}>
    {(actor, onAccessError) => <RidesPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function RidesPanel({ actor, establishmentId, onAccessError }) {
  const client = useQueryClient(), navigate = useNavigate(), [selected, setSelected] = useState(null),
    [dirty, setDirty] = useState(false), [operationBusy, setBusy] = useState(false), [galleryLocked, setGalleryLocked] = useState(false), [formGuard, setFormGuard] = useState(false), [destination, setDestination] = useState(null);
  const busy = operationBusy || galleryLocked || formGuard;
  const [canSave, setCanSave] = useState(false), notify = useNotification();
  const [page, setPage] = useState(1), [filters, setFilters] = useState({ name: "", status: "", period: "" });
  const list = useQuery(rideListOptions(actor.id, establishmentId, page, filters));
  const detail = useQuery(rideDetailOptions(actor.id, establishmentId, selected && selected !== "new" ? selected : null));
  const denied = useParkingAccess(list.error || detail.error, onAccessError);
  const blocker = useBlocker(dirty || busy), stay = useRef(null), opener = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy) return; const warn = ride => { ride.preventDefault(); ride.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  useEffect(() => { if (destination && !dirty && !busy) navigate(`/gestion/establecimientos/${destination}/salidas`); }, [destination, dirty, busy, navigate]);
  function select(id) { if (busy) return; if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return; setDirty(false); setCanSave(false); setSelected(id); }
  async function saved(result) {
    client.setQueryData([...ridesKey(actor.id, result.establishmentId), result.id], result);
    await Promise.all([client.invalidateQueries({ queryKey: ridesKey(actor.id, establishmentId) }),
      client.invalidateQueries({ queryKey: ["activities"] })]);
    if (result.establishmentId !== establishmentId) { await client.invalidateQueries({ queryKey: ridesKey(actor.id, result.establishmentId) }); setDirty(false); setFormGuard(false); setSelected(null); setDestination(result.establishmentId); notify?.({ message: "Salida guardada correctamente.", type: "success" }); return; }
    setDirty(false); if (selected === "new") setSelected(result.id); else setSelected(null);
    notify?.({ message: "Salida guardada correctamente.", type: "success" });
  }
  const blockedDialog = blocker.state === "blocked" && <GalleryNavigationWarning><section role="alertdialog" aria-modal="true" aria-labelledby="rides-unsaved" className={shared.confirmation}>
      <h2 id="rides-unsaved">{galleryLocked ? "Operación de imágenes pendiente" : "Cambios sin guardar"}</h2><p>{galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stay} type="button" className={workbench.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={workbench.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button></section></GalleryNavigationWarning>;
  return <div className={shared.stack}>
    {!selected && blockedDialog}
    <section className={workbench.panel}>
      <ActivityFilters filters={filters} onChange={value => { setPage(1); setFilters(value); }} kind="salida" create={<button className={workbench.button} disabled={busy} onClick={event => { opener.current = event.currentTarget; select("new"); }}>Crear nuevo</button>} />
      {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending ? <p role="status">Cargando salidas…</p> : list.isError ? <>
        <p role="alert" className={shared.error}>No se han podido cargar las salidas.</p><button className={workbench.secondary} onClick={() => list.refetch()}>Reintentar</button></> : <>
        {!list.data.items.length ? <p>{Object.values(filters).some(value => value.trim()) ? "No hay resultados para estos filtros." : page === 1 ? "No hay salidas en este establecimiento." : "No hay salidas en esta página."}</p> : <ul className={workbench.list}>{list.data.items.map(ride => <li key={ride.id}>
          <button type="button" className={workbench.activityRow} aria-label={`Ver salida ${ride.title}, ID ${ride.id}, ${statuses[ride.publicationStatus]}, ${ride.cancelled ? "cancelada" : "no cancelada"}, ${formatCompactTime(ride.startsAt)}`} disabled={busy} onClick={event => { opener.current = event.currentTarget; select(ride.id); }}><span>{ride.title}</span><span className={dashboard.secondary}>ID {ride.id}</span><span className={summary.reservationStatus}>{statuses[ride.publicationStatus]} · {ride.cancelled ? "Cancelada" : "No cancelada"}</span><time dateTime={ride.startsAt}>{formatCompactTime(ride.startsAt)}</time></button></li>)}</ul>}
        <ActivityPagination page={page} onChange={setPage} query={list} label="Paginación de salidas" /></>}
    </section>
    {selected === "new" && <AccountDialog eyebrow="Gestión de establecimientos" title="Crear salida" titleId="managed-ride-create-title" opener={opener} pending={busy} onClose={() => select(null)} wide="large">
      {blockedDialog}
      <section className={workbench.panel}>
        <RideForm inline management key="new" actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onDirty={setDirty} onCanSave={setCanSave} onBusy={setBusy} onCloseGuard={setFormGuard} onSaved={saved} onClose={() => select(null)} onRefresh={async () => { const result = await list.refetch(); await client.invalidateQueries({ queryKey: ["activities"] }); return result; }} />
        <div className={detailStyles.footer}><button type="submit" form="ride-edit-form" className={workbench.button} disabled={busy || !canSave}>{operationBusy ? "Guardando…" : "Guardar"}</button></div>
      </section>
    </AccountDialog>}
    {selected && selected !== "new" && <AccountDialog eyebrow="Gestión de establecimientos" title="Editar salida" titleId="managed-ride-title" opener={opener} pending={busy} onClose={() => select(null)} wide="large">
      {blockedDialog}
      {detail.isPending ? <p role="status">Cargando detalle…</p> : detail.isError && !detail.data ? <section className={workbench.panel}>
      <p role="alert">{detail.error.status === 404 ? "La salida no está disponible en este establecimiento." : "No se ha podido cargar la salida."}</p><button className={workbench.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></section> :
      <section className={workbench.panel}>
        <RideForm inline management key={`form-${selected}`} actor={actor} establishmentId={establishmentId} ride={detail.data} routeDetails={<RideRouteItinerary route={detail.data.route} />} onAccessError={onAccessError} onDirty={setDirty} onCanSave={setCanSave} onBusy={setBusy} onCloseGuard={setFormGuard} onSaved={saved} onClose={() => select(null)} onRefresh={async target => {
          let result;
          if (target && target !== establishmentId) {
            try { result = { isSuccess: true, data: await client.fetchQuery(rideDetailOptions(actor.id, target, selected)) }; }
            catch { result = await detail.refetch(); }
          } else result = await detail.refetch();
          if (result.isSuccess) await Promise.all([client.invalidateQueries({ queryKey: ridesKey(actor.id, establishmentId) }),
            client.invalidateQueries({ queryKey: ["activities"] })]);
          return result;
        }} />
        <div className={detailStyles.footer}><ManagedActivityGallery directEditor key={selected} actor={actor} activity={detail.data} establishmentId={establishmentId}
          unavailable={detail.isError && detail.error.status === 404} disabled={operationBusy || formGuard}
          onLockChange={setGalleryLocked} onAccessError={onAccessError} />
          <button type="submit" form="ride-edit-form" className={workbench.button} disabled={busy || !canSave}>{operationBusy ? "Guardando…" : "Guardar"}</button>
        </div>
      </section>}
    </AccountDialog>}
  </div>;
}
