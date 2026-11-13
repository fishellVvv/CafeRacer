import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useBlocker } from "react-router";
import EstablishmentNavigation from "../EstablishmentNavigation/EstablishmentNavigation.jsx";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import RouteFacts from "../../routes/RouteFacts.jsx";
import RoutePoints from "../../routes/RoutePoints.jsx";
import ManagedRouteGpx from "../../routes/ManagedRouteGpx/ManagedRouteGpx.jsx";
import ManagedRouteGallery from "../../routes/ManagedRouteGallery/ManagedRouteGallery.jsx";
import PointsEditor from "./PointsEditor.jsx";
import { detailOptions, listOptions } from "../managedRoutes.js";
import shared from "../../workspace.module.css";

const status = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
import EditRoute from "./EditRoute.jsx";
import CreateRoute from "./CreateRoute.jsx";

export default function ManagedRoutesPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Rutas del establecimiento" establishmentId={establecimientoId} accessLabel="a las rutas" showParkingLink={false}>
    {(actor, onAccessError) => <div className={shared.workspace}>
      <EstablishmentNavigation establishmentId={establecimientoId} activeSection="routes" />
      <RoutesPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />
    </div>}
  </ParkingPage>;
}

function RoutesPanel({ actor, establishmentId, onAccessError }) {
  const query = useQuery(listOptions(actor.id, establishmentId)), denied = useParkingAccess(query.error, onAccessError);
  const [selected, setSelected] = useState(null), [revision, setRevision] = useState(0), [success, setSuccess] = useState(false), [dirty, setDirty] = useState(false),
    [galleryLocked, setGalleryLocked] = useState(false), [gpxLocked, setGpxLocked] = useState(false), [createBusy, setCreateBusy] = useState(false);
  const fileLocked = galleryLocked || gpxLocked;
  const blocker = useBlocker(dirty || fileLocked), stayButton = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stayButton.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !fileLocked) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, fileLocked]);
  return <div>
    {blocker.state === "blocked" && <section role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" className={shared.confirmation}>
      <h2 id="unsaved-title">{gpxLocked ? "Operación GPX pendiente" : galleryLocked ? "Operación de imágenes pendiente" : "Cambios sin guardar"}</h2>
      <p>{gpxLocked ? "Consulta o completa la operación GPX antes de salir." : galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stayButton} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={fileLocked} onClick={() => blocker.proceed()}>Descartar y salir</button>
    </section>}
    <p>Establecimiento <strong>{establishmentId}</strong></p>
    <section className={shared.panel}>
      <h2 className={shared.subtitle}>Rutas del establecimiento</h2>
      {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando rutas…</p> : query.isError ? <>
        <p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se han podido cargar las rutas."}</p>
        <button className={shared.secondary} type="button" onClick={() => query.refetch()}>Reintentar</button></> :
        !query.data.length ? <p>No hay rutas para este establecimiento.</p> : <ul className={shared.users}>{query.data.map(route => <li key={route.id}>
          <div className={shared.userSummary}><h3>{route.name}</h3><p>{status[route.publicationStatus]} · {route.responsibleEstablishmentId === null ? "Gestión central" : "Gestión del establecimiento"}</p><RouteFacts route={route} /></div>
          <button type="button" className={shared.secondary} disabled={fileLocked} onClick={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setDirty(false); setSelected(route.id); } }}>Ver ruta {route.name}</button>
        </li>)}</ul>}
    </section>
    {success && <p role="status" className={shared.success}>Ruta creada.</p>}
    {selected && <RouteDetail key={selected} actor={actor} establishmentId={establishmentId} id={selected} onAccessError={onAccessError} onDirty={setDirty}
      galleryLocked={galleryLocked} onGalleryLock={setGalleryLocked} gpxLocked={gpxLocked} onGpxLock={setGpxLocked} createBusy={createBusy} />}
    {actor.administrativeRole === "establishment_manager" && <CreateRoute key={revision} blocked={dirty || fileLocked} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onBusy={setCreateBusy}
      onCreated={route => { setSelected(route.id); setSuccess(true); setRevision(value => value + 1); }} onChecked={async () => { const result = await query.refetch(); if (result.isSuccess) setRevision(value => value + 1); }} />}
  </div>;
}

function RouteDetail({ actor, establishmentId, id, onAccessError, onDirty, galleryLocked, onGalleryLock, gpxLocked, onGpxLock, createBusy }) {
  const [editing, setEditing] = useState(false), [editingPoints, setEditingPoints] = useState(false), [saved, setSaved] = useState(false);
  const dirtyParts = useRef({ general: false, points: false });
  function updateDirty(part, value) { dirtyParts.current[part] = value; onDirty(dirtyParts.current.general || dirtyParts.current.points); }
  const query = useQuery(detailOptions(actor.id, establishmentId, id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  if (query.isPending) return <p role="status">Cargando detalle…</p>;
  if (query.isError && !query.data) return <section className={shared.panel}><p role="alert">{query.error.status === 404 ? "La ruta no está disponible." : "No se ha podido cargar el detalle."}</p><button className={shared.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></section>;
  const route = query.data;
  return <section className={shared.panel}><h2 className={shared.subtitle}>{route.name}</h2>
    <p>{status[route.publicationStatus]} · Origen: {route.originEstablishmentId}</p>
    <p>{route.responsibleEstablishmentId === null ? "Responsabilidad: administración central" : `Responsabilidad: establecimiento ${route.responsibleEstablishmentId}`}</p>
    {route.shortDescription && <p>{route.shortDescription}</p>}{route.fullDescription && <p>{route.fullDescription}</p>}
    <RouteFacts route={route} /><h3>Recorrido</h3><RoutePoints points={route.points} />
    <fieldset disabled={galleryLocked || gpxLocked} style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}>
    {actor.administrativeRole === "establishment_manager" && route.responsibleEstablishmentId === establishmentId && (editingPoints
      ? <PointsEditor key={id} points={route.points} routeId={id} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onRefresh={() => query.refetch()} published={route.publicationStatus === "published"} onDirty={value => updateDirty("points", value)} onClose={() => setEditingPoints(false)} />
      : <button type="button" className={shared.secondary} onClick={() => setEditingPoints(true)}>Editar recorrido</button>)}
    {saved && <p role="status" className={shared.success}>Cambios guardados.</p>}
    {actor.administrativeRole === "establishment_manager" && route.responsibleEstablishmentId === establishmentId && (editing
      ? <EditRoute actor={actor} establishmentId={establishmentId} route={route} onAccessError={onAccessError} onDirty={value => updateDirty("general", value)} onClose={(confirmed = false) => { setEditing(false); updateDirty("general", false); if (confirmed) setSaved(true); }} onRefresh={() => query.refetch()} />
      : <button type="button" className={shared.secondary} onClick={() => setEditing(true)}>Editar datos generales</button>)}
    </fieldset>
    <ManagedRouteGallery route={route} actor={actor} establishmentId={establishmentId} disabled={editing || editingPoints || createBusy || gpxLocked}
      onLockChange={onGalleryLock} onAccessError={onAccessError} />
    <ManagedRouteGpx actor={actor} route={route} establishmentId={establishmentId} disabled={editing || editingPoints || createBusy || galleryLocked}
      onLockChange={onGpxLock} onAccessError={onAccessError} />
  </section>;
}
