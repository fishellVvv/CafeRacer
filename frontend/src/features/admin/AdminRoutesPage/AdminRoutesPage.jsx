import GalleryNavigationWarning from "../../../components/ManagedImageGallery/GalleryNavigationWarning.jsx";
import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { useQuery } from "@tanstack/react-query";
import AdminPage from "../AdminPage/AdminPage.jsx";
import PublicationActions from "./PublicationActions.jsx";
import PointsEditor from "../../management/ManagedRoutesPage/PointsEditor.jsx";
import EditRoute from "../../management/ManagedRoutesPage/EditRoute.jsx";
import CreateRoute from "../../management/ManagedRoutesPage/CreateRoute.jsx";
import { detailOptions, listOptions } from "../../management/managedRoutes.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import RouteFacts from "../../routes/RouteFacts.jsx";
import RoutePoints from "../../routes/RoutePoints.jsx";
import ManagedRouteGpx from "../../routes/ManagedRouteGpx/ManagedRouteGpx.jsx";
import ManagedRouteGallery from "../../routes/ManagedRouteGallery/ManagedRouteGallery.jsx";
import shared from "../../workspace.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const status = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
const responsibility = route => route.responsibleEstablishmentId === null ? "Administración central" : `Establecimiento ${route.responsibleEstablishmentId}`;

export default function AdminRoutesPage() {
  return <AdminPage title="Administración de rutas">{(actor, onAccessError) =>
    <RoutesPanel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}

function RoutesPanel({ actor, onAccessError }) {
  const notify = useNotification();
  const query = useQuery(listOptions(actor.id, null)), denied = useParkingAccess(query.error, onAccessError);
  const [selected, setSelected] = useState(null), [revision, setRevision] = useState(0), [dirty, setDirty] = useState(false),
    [transitionBusy, setTransitionBusy] = useState(false), [galleryLocked, setGalleryLocked] = useState(false), [gpxLocked, setGpxLocked] = useState(false), [createBusy, setCreateBusy] = useState(false);
  const fileLocked = galleryLocked || gpxLocked;
  const blocker = useBlocker(dirty || transitionBusy || fileLocked), stay = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !transitionBusy && !fileLocked) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, transitionBusy, fileLocked]);
  return <div>
    {blocker.state === "blocked" && <GalleryNavigationWarning><section role="alertdialog" aria-modal="true" aria-labelledby="admin-unsaved" className={shared.confirmation}>
      <h2 id="admin-unsaved">{gpxLocked ? "Operación GPX pendiente" : galleryLocked ? "Operación de imágenes pendiente" : transitionBusy ? "Operación en curso" : "Cambios sin guardar"}</h2>
      <p>{gpxLocked ? "Consulta o completa la operación GPX antes de salir." : galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : transitionBusy ? "Espera a que termine la operación." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={transitionBusy || fileLocked} onClick={() => blocker.proceed()}>Descartar y salir</button></section></GalleryNavigationWarning>}
    <section className={shared.panel}><h2 className={shared.subtitle}>Todas las rutas</h2>
      {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando rutas…</p> : query.isError ? <>
        <p role="alert" className={shared.error}>No se han podido cargar las rutas.</p><button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar</button></>
        : !query.data.length ? <p>No hay rutas registradas.</p> : <ul className={shared.users}>{query.data.map(route => <li key={route.id}>
          <div className={shared.userSummary}><h3>{route.name}</h3><p>{status[route.publicationStatus]} · Origen: {route.originEstablishmentId ?? "central"} · Responsable: {responsibility(route)}</p><RouteFacts route={route} /></div>
          <button type="button" className={shared.secondary} disabled={transitionBusy || fileLocked} onClick={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setDirty(false); setSelected(route.id); } }}>Ver ruta {route.name}</button>
        </li>)}</ul>}
    </section>
    {selected && <Detail key={selected} actor={actor} id={selected} onAccessError={onAccessError} onDirty={setDirty} dirty={dirty} onBusy={setTransitionBusy} transitionBusy={transitionBusy}
      galleryLocked={galleryLocked} onGalleryLock={setGalleryLocked} gpxLocked={gpxLocked} onGpxLock={setGpxLocked} createBusy={createBusy} />}
    <CreateRoute key={revision} blocked={dirty || transitionBusy || fileLocked} actor={actor} establishmentId={null} onAccessError={onAccessError} onBusy={setCreateBusy}
      onCreated={route => { setSelected(route.id); notify?.({ type: "success", message: "Ruta creada." }); setRevision(value => value + 1); }}
      onChecked={async () => { const result = await query.refetch(); if (result.isSuccess) setRevision(value => value + 1); }} />
  </div>;
}

function Detail({ actor, id, onAccessError, onDirty, dirty, onBusy, transitionBusy, galleryLocked, onGalleryLock, gpxLocked, onGpxLock, createBusy }) {
  const [editing, setEditing] = useState(false), [editingPoints, setEditingPoints] = useState(false), [publicationBlocked, setPublicationBlocked] = useState(false);
  const notify = useNotification();
  const dirtyParts = useRef({ general: false, points: false });
  function updateDirty(part, value) { dirtyParts.current[part] = value; onDirty(dirtyParts.current.general || dirtyParts.current.points); }
  const query = useQuery(detailOptions(actor.id, null, id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  if (query.isPending) return <p role="status">Cargando detalle…</p>;
  if (query.isError && !query.data) return <section className={shared.panel}><p role="alert">{query.error.status === 404 ? "La ruta no está disponible." : "No se ha podido cargar el detalle."}</p><button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></section>;
  const route = query.data;
  return <section className={shared.panel}><h2 className={shared.subtitle}>{route.name}</h2>
    <p>{status[route.publicationStatus]} · Origen: {route.originEstablishmentId ?? "central"} · Responsable: {responsibility(route)}</p>
    {route.shortDescription && <p>{route.shortDescription}</p>}{route.fullDescription && <p>{route.fullDescription}</p>}
    <RouteFacts route={route} /><h3>Recorrido</h3><RoutePoints points={route.points} />
    <PublicationActions key={id} route={route} actor={actor} dirty={dirty || galleryLocked || gpxLocked} onAccessError={onAccessError} onRefresh={() => query.refetch()} onBusy={onBusy} onFileBlock={setPublicationBlocked} />
    <fieldset disabled={transitionBusy || galleryLocked || gpxLocked} style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}>
    {editingPoints ? <PointsEditor key={id} points={route.points} routeId={id} actor={actor} establishmentId={null}
      onAccessError={onAccessError} onRefresh={() => query.refetch()} published={route.publicationStatus === "published"}
      onDirty={value => updateDirty("points", value)} onClose={() => setEditingPoints(false)} />
      : <button type="button" className={shared.secondary} onClick={() => setEditingPoints(true)}>Editar recorrido</button>}
    {editing ? <EditRoute actor={actor} establishmentId={null} route={route} onAccessError={onAccessError} onDirty={value => updateDirty("general", value)}
      onClose={(confirmed = false) => { setEditing(false); updateDirty("general", false); if (confirmed) notify?.({ type: "success", message: "Cambios guardados." }); }} onRefresh={() => query.refetch()} />
      : <button type="button" className={shared.secondary} onClick={() => setEditing(true)}>Editar datos generales</button>}
    </fieldset>
    <ManagedRouteGallery route={route} actor={actor} establishmentId={null} disabled={editing || editingPoints || transitionBusy || createBusy || publicationBlocked || gpxLocked}
      onLockChange={onGalleryLock} onAccessError={onAccessError} />
    <ManagedRouteGpx actor={actor} route={route} establishmentId={null} disabled={editing || editingPoints || transitionBusy || createBusy || publicationBlocked || galleryLocked}
      onLockChange={onGpxLock} onAccessError={onAccessError} />
  </section>;
}
