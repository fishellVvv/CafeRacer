import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { isIdentifier } from "../../auth/auth.js";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { formatParkingTime } from "../../parking/dates.js";
import { managedReservationDetailOptions, managedReservationsOptions } from "../managedReservations.js";
import CancellationAction from "../../reservations/CancellationAction.jsx";
import shared from "../../workspace.module.css";

const labels = { event: "Evento", ride: "Salida organizada", parking: "Aparcamiento" };
export default function ManagedReservationsPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Reservas y participantes" establishmentId={establecimientoId} accessLabel="a las reservas" showParkingLink={false}>
    {(actor, onAccessError) => <Panel key={`${actor.id}:${establecimientoId}`} actor={actor} establishment={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function Panel({ actor, establishment, onAccessError }) {
  const [type, setType] = useState(""), [resourceId, setResourceId] = useState(""), [filter, setFilter] = useState(null),
    [page, setPage] = useState(1), [selected, setSelected] = useState(null), [invalid, setInvalid] = useState(false);
  const list = useQuery(managedReservationsOptions(actor.id, establishment, page, filter));
  const detail = useQuery(managedReservationDetailOptions(actor.id, establishment, selected));
  const denied = useParkingAccess(list.error?.status === 401 || list.error?.status === 403 ? list.error : detail.error, onAccessError);
  function submit(event) {
    event.preventDefault();
    if ((type || resourceId) && (!type || !isIdentifier(resourceId))) { setInvalid(true); return; }
    setInvalid(false); setSelected(null); setPage(1); setFilter(type ? { type, id: resourceId } : null);
  }
  return <div className={shared.workspace}>
    <nav className={shared.navigation} aria-label="Gestión del establecimiento">
      <Link className={shared.navLink} to={`/gestion/establecimientos/${establishment}/informacion`}>Información</Link>
      <Link className={shared.navLink} to={`/gestion/establecimientos/${establishment}/eventos`}>Eventos</Link>
      <Link className={shared.navLink} to={`/gestion/establecimientos/${establishment}/salidas`}>Salidas</Link>
      <Link className={shared.navLink} to={`/gestion/establecimientos/${establishment}/rutas`}>Rutas</Link>
      <Link className={shared.navLink} to={`/gestion/establecimientos/${establishment}/aparcamiento`}>Aparcamiento</Link>
      <Link className={shared.navLink} aria-current="page" to={`/gestion/establecimientos/${establishment}/reservas`}>Reservas y participantes</Link>
    </nav>
    <div className={shared.content}><p>Establecimiento <strong>{establishment}</strong> · Horarios de Europe/Madrid.</p>
      <section className={shared.panel}><h2 className={shared.subtitle}>Reservas</h2>
        <form onSubmit={submit}><div className={shared.fields}>
          <div className={shared.field}><label htmlFor="resource-type">Tipo de recurso</label><select id="resource-type" value={type} onChange={event => setType(event.target.value)}>
            <option value="">Todos</option><option value="event">Evento</option><option value="ride">Salida organizada</option><option value="parking">Aparcamiento</option></select></div>
          <div className={shared.field}><label htmlFor="resource-id">Identificador del recurso</label><input id="resource-id" inputMode="numeric" value={resourceId} onChange={event => setResourceId(event.target.value)} aria-invalid={invalid} aria-describedby={invalid ? "filter-error" : undefined} />
            {invalid && <p id="filter-error" className={shared.fieldError} role="alert">Indica conjuntamente un tipo y un identificador válido, o deja ambos vacíos.</p>}</div>
        </div><button className={shared.button} type="submit">Aplicar filtro</button></form>
        {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending || list.isFetching ? <p role="status">Cargando reservas…</p> : list.isError ? <>
          <p role="alert" className={shared.error}>{list.error.status === 404 ? "El recurso no está disponible en este establecimiento." : "No se han podido consultar las reservas."}</p>
          <button type="button" className={shared.secondary} onClick={() => list.refetch()}>Reintentar</button></> : !list.data.items.length ? <p>No hay reservas para esta consulta.</p> :
          <ul className={shared.users} aria-label="Reservas del establecimiento">{list.data.items.map(row => <li key={row.id}><div className={shared.userSummary}>
            <h3>{labels[row.resourceType]}{row.resourceTitle ? ` · ${row.resourceTitle}` : ""}</h3>
            <p>Recurso {row.resourceId}</p>
            <p>Reserva {row.id} · {row.status === "confirmed" ? "Confirmada" : "Cancelada"} · {formatParkingTime(row.startsAt)}</p>
            <p>Participante {row.participant.id}: {row.participant.name} {row.participant.lastName} · {row.creditsSpent} créditos consumidos</p></div>
            <button type="button" className={shared.secondary} onClick={() => setSelected(row.id)}>Ver reserva {row.id}</button></li>)}</ul>}
        <nav className={shared.actions} aria-label="Paginación de reservas"><button type="button" className={shared.secondary} disabled={page === 1 || list.isFetching} onClick={() => { setSelected(null); setPage(page - 1); }}>Anterior</button>
          <span>Página {page}</span><button type="button" className={shared.secondary} disabled={list.isFetching || list.isError || !list.data?.pagination.hasNextPage} onClick={() => { setSelected(null); setPage(page + 1); }}>Siguiente</button></nav>
      </section>
      {!denied && selected && <section className={shared.panel}><h2 className={shared.subtitle}>Reserva {selected}</h2>
        {detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError ? <>
          <p role="alert" className={shared.error}>{detail.error.status === 404 ? "La reserva no está disponible en este establecimiento." : "No se ha podido consultar el detalle."}</p>
          {detail.error.status !== 404 && <button type="button" className={shared.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button>}</> : <>
          <p>{labels[detail.data.resourceType]}{detail.data.resourceTitle ? ` · ${detail.data.resourceTitle}` : ""} · {detail.data.status === "confirmed" ? "Confirmada" : "Cancelada"}</p>
          <p>Recurso {detail.data.resourceId}</p>
          <p>Participante {detail.data.participant.id}: {detail.data.participant.name} {detail.data.participant.lastName}</p>
          <p>Correo: {detail.data.participant.email ?? "No disponible"} · Teléfono: {detail.data.participant.phone ?? "No disponible"}</p>
          <p>Inicio: {formatParkingTime(detail.data.startsAt)} · Fin: {formatParkingTime(detail.data.endsAt)}</p>
          <p>Créditos consumidos: {detail.data.creditsSpent}</p>
          <p>Plazo voluntario del titular: {detail.data.canCancel ? "Disponible" : "No disponible"}.</p>
          <p>Plazo administrativo: {detail.data.canCancelAdministratively ? "Disponible" : "No disponible"}.</p>
          </>}
        {detail.data && <CancellationAction key={detail.data.id} reservation={detail.data} actor={actor} establishment={establishment} readError={detail.isError} onAccessError={onAccessError} onInspect={() => detail.refetch()} />}
        <button type="button" className={shared.secondary} onClick={() => setSelected(null)}>Cerrar detalle</button>
      </section>}
    </div>
  </div>;
}
