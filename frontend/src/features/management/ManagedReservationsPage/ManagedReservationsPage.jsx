import workbench from "../workbench.module.css";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { formatCompactTime } from "../../parking/dates.js";
import { managedReservationDetailOptions, managedReservationsOptions } from "../managedReservations.js";
import CancellationAction from "../../reservations/CancellationAction.jsx";
import shared from "../../workspace.module.css";
import AccountDialog from "../../account/AccountDialog.jsx";
import ActivityPagination from "../ActivityPagination.jsx";
import filters from "../ActivityFilters.module.css";
import styles from "./ManagedReservationsPage.module.css";
import { reservationResourceOptions } from "./resourceOptions.js";

const labels = { event: "Evento", ride: "Salida organizada", parking: "Aparcamiento" };
export default function ManagedReservationsPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Reservas y participantes" establishmentId={establecimientoId} accessLabel="a las reservas" showParkingLink={false}>
    {(actor, onAccessError) => <Panel key={`${actor.id}:${establecimientoId}`} actor={actor} establishment={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function Panel({ actor, establishment, onAccessError }) {
  const [type, setType] = useState(""), [resourceId, setResourceId] = useState(""),
    [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const [blocking, setBlocking] = useState(false), opener = useRef(null), listContainer = useRef(null);
  const filter = type && resourceId ? { type, id: resourceId } : null;
  const list = useQuery(managedReservationsOptions(actor.id, establishment, page, filter));
  const detail = useQuery(managedReservationDetailOptions(actor.id, establishment, selected));
  const resources = useQuery(reservationResourceOptions(actor.id, establishment, type));
  const accessError = [list.error, detail.error, resources.error].find(error => [401, 403].includes(error?.status));
  const denied = useParkingAccess(accessError, onAccessError);
  return <div className={shared.stack}>
    <div className={shared.content}>
      <section className={workbench.panel}>
        <div className={filters.toolbar}>
          <div className={shared.field}><label htmlFor="resource-type">Tipo de recurso</label><select id="resource-type" value={type} onChange={event => { if (resourceId) setPage(1); setResourceId(""); setSelected(null); setType(event.target.value); }}>
            <option value="">Todos</option><option value="event">Evento</option><option value="ride">Salida organizada</option><option value="parking">Aparcamiento</option></select></div>
          <div className={shared.field}><label htmlFor="resource-id">Recurso</label><select id="resource-id" value={resourceId} disabled={!type || resources.isPending || resources.isError}
            onChange={event => { setSelected(null); setResourceId(event.target.value); setPage(1); }}>
            <option value="">Todos</option>{resources.data?.map(item => <option key={item.id} value={item.id}>
              {type === "parking" ? `Bloque ${item.id.padStart(3, "0")} · ${formatCompactTime(item.startsAt)} – ${formatCompactTime(item.endsAt)}` : item.title}{item.cancelled ? " · Cancelado" : ""}
            </option>)}
          </select>
          {type && resources.isPending && <p role="status">Cargando recursos…</p>}
          {type && resources.isError && !denied && <><p role="alert" className={shared.error}>No se han podido cargar los recursos.</p><button type="button" className={workbench.secondary} onClick={() => resources.refetch()}>Reintentar recursos</button></>}
          </div>
        </div>
        <div ref={listContainer} className={styles.listContainer} tabIndex={-1}>
        {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending || list.isFetching ? <p role="status">Cargando reservas…</p> : list.isError ? <>
          <p role="alert" className={shared.error}>{list.error.status === 404 ? "El recurso no está disponible en este establecimiento." : "No se han podido consultar las reservas."}</p>
          <button type="button" className={workbench.secondary} onClick={() => list.refetch()}>Reintentar</button></> : !list.data.items.length ? <p>No hay reservas para esta consulta.</p> :
          <ul className={workbench.list} aria-label="Reservas del establecimiento">{list.data.items.map(row => <li key={row.id}>
            <button type="button" className={styles.row} aria-label={`Ver reserva ${row.id}`} onClick={event => { opener.current = event.currentTarget; setSelected(row.id); }}>
              <span className={styles.resource}>{labels[row.resourceType]}{row.resourceType === "parking" ? ` · Bloque ${row.resourceId}` : row.resourceTitle ? ` · ${row.resourceTitle}` : ` · Recurso ${row.resourceId}`}</span>
              <span className={row.status === "confirmed" ? styles.confirmed : styles.cancelled}>{row.status === "confirmed" ? "Confirmada" : "Cancelada"}</span>
              <span className={styles.identifier}>Reserva {row.id}</span>
              <span className={styles.participant}>{row.participant.name} {row.participant.lastName}</span>
              <time className={styles.start} dateTime={row.startsAt}>{formatCompactTime(row.startsAt)}</time>
              <span className={styles.credits}>{row.creditsSpent} créditos consumidos</span>
            </button></li>)}</ul>}
        </div>
        <ActivityPagination page={page} onChange={next => { setSelected(null); setPage(next); }} query={list} label="Paginación de reservas" />
      </section>
      {!denied && selected && <AccountDialog eyebrow="Gestión de establecimientos" title={`Reserva ${selected.padStart(3, "0")}`} titleId="managed-reservation-title" opener={opener} fallbackFocus={listContainer} pending={blocking} onClose={() => setSelected(null)}>
        {detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError ? <>
          <p role="alert" className={shared.error}>{detail.error.status === 404 ? "La reserva no está disponible en este establecimiento." : "No se ha podido consultar el detalle."}</p>
          {detail.error.status !== 404 && <button type="button" className={workbench.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button>}</> : <>
          <div className={styles.detailHeading}><span>{labels[detail.data.resourceType]}{detail.data.resourceType === "parking" ? ` · Bloque ${detail.data.resourceId.padStart(3, "0")}` : detail.data.resourceTitle ? ` · ${detail.data.resourceTitle}` : ` · Recurso ${detail.data.resourceId}`}</span>
            <span className={detail.data.status === "confirmed" ? styles.confirmed : styles.cancelled}>{detail.data.status === "confirmed" ? "Confirmada" : "Cancelada"}</span></div>
          <dl className={styles.detailFacts}>
            <div className={styles.full}><dt>Participante</dt><dd>{detail.data.participant.name} {detail.data.participant.lastName}</dd></div>
            <div><dt>Correo electrónico</dt><dd>{detail.data.participant.email ?? "No disponible"}</dd></div>
            <div><dt>Teléfono</dt><dd>{detail.data.participant.phone ?? "No disponible"}</dd></div>
            <div><dt>Inicio</dt><dd><time dateTime={detail.data.startsAt}>{formatCompactTime(detail.data.startsAt)}</time></dd></div>
            <div><dt>Fin</dt><dd><time dateTime={detail.data.endsAt}>{formatCompactTime(detail.data.endsAt)}</time></dd></div>
            <div><dt>Créditos consumidos</dt><dd>{detail.data.creditsSpent}</dd></div>
          </dl>
          {!detail.data.canCancelAdministratively && <p className={styles.cancellationInfo}>La cancelación administrativa no está disponible para esta reserva.</p>}
          </>}
        {detail.data && <div className={styles.detailActions}><CancellationAction key={detail.data.id} reservation={detail.data} actor={actor} establishment={establishment} readError={detail.isError} buttonStyles={{ ...workbench, destructive: styles.destructive }} modalReview onSuccess={() => { setBlocking(false); setSelected(null); }} onBlockingChange={setBlocking} onAccessError={onAccessError} onInspect={() => detail.refetch()} /></div>}
      </AccountDialog>}
    </div>
  </div>;
}
