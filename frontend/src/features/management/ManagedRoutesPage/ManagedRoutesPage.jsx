import GalleryNavigationWarning from "../../../components/ManagedImageGallery/GalleryNavigationWarning.jsx";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useParams, useBlocker } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import AccountDialog from "../../account/AccountDialog.jsx";
import RouteItinerary from "../../routes/RouteItinerary.jsx";
import itineraryStyles from "../ManagedRidesPage/RideRouteItinerary.module.css";
import ManagedRouteGpx from "../../routes/ManagedRouteGpx/ManagedRouteGpx.jsx";
import ManagedRouteGallery from "../../routes/ManagedRouteGallery/ManagedRouteGallery.jsx";
import PointsEditor from "./PointsEditor.jsx";
import { detailOptions, listOptions } from "../managedRoutes.js";
import { operationalOptions } from "../operational.js";
import shared from "../../workspace.module.css";
import workbench from "../workbench.module.css";
import styles from "./ManagedRoutesPage.module.css";
import EditRoute from "./EditRoute.jsx";
import CreateRoute from "./CreateRoute.jsx";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const status = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
const difficulty = { easy: "Fácil", medium: "Media", difficult: "Difícil" };
const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

export default function ManagedRoutesPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Rutas del establecimiento" establishmentId={establecimientoId} accessLabel="a las rutas" showParkingLink={false}>
    {(actor, onAccessError) => <div className={shared.stack}>
      <RoutesPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />
    </div>}
  </ParkingPage>;
}

function RoutesPanel({ actor, establishmentId, onAccessError }) {
  const notify = useNotification();
  const query = useQuery(listOptions(actor.id, establishmentId)), denied = useParkingAccess(query.error, onAccessError);
  const [selected, setSelected] = useState(null), [revision, setRevision] = useState(0), [dirty, setDirty] = useState(false),
    [galleryLocked, setGalleryLocked] = useState(false), [gpxLocked, setGpxLocked] = useState(false), [createBusy, setCreateBusy] = useState(false),
    [editBusy, setEditBusy] = useState(false), [pointsBusy, setPointsBusy] = useState(false), [name, setName] = useState(""), [filter, setFilter] = useState("");
  const fileLocked = galleryLocked || gpxLocked, busy = fileLocked || createBusy || editBusy || pointsBusy;
  const blocker = useBlocker(dirty || busy), stayButton = useRef(null), opener = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stayButton.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  function close() { if (busy || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?"))) return; setDirty(false); setSelected(null); }
  function open(event, id) { if (busy) return; opener.current = event.currentTarget; setSelected(id); }
  const results = query.data?.filter(route => route.name.toLocaleLowerCase("es").includes(name.trim().toLocaleLowerCase("es")) && (!filter || route.publicationStatus === filter)) ?? [];
  const blockedDialog = blocker.state === "blocked" && <GalleryNavigationWarning><section role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" className={shared.confirmation}>
      <h2 id="unsaved-title">{gpxLocked ? "Operación GPX pendiente" : galleryLocked ? "Operación de imágenes pendiente" : busy ? "Operación pendiente" : "Cambios sin guardar"}</h2>
      <p>{busy ? "Consulta o completa la operación antes de salir." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stayButton} type="button" className={workbench.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={workbench.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button>
    </section></GalleryNavigationWarning>;
  return <div>
    {!selected && blockedDialog}
    <section className={workbench.panel}>
      <div className={styles.toolbar}>
        <div className={shared.field}><label htmlFor="route-search">Buscar por nombre</label><input id="route-search" type="search" value={name} onChange={event => setName(event.target.value)} /></div>
        <div className={shared.field}><label htmlFor="route-status">Estado</label><select id="route-status" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Todos</option>{Object.entries(status).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
        {actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === establishmentId && <div className={styles.create}><button type="button" className={workbench.button} disabled={busy} onClick={event => open(event, "new")}>Crear nuevo</button></div>}
      </div>
      {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando rutas…</p> : query.isError ? <>
        <p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se han podido cargar las rutas."}</p>
        <button className={workbench.secondary} type="button" onClick={() => query.refetch()}>Reintentar</button></> :
        !results.length ? <p>{query.data.length ? "No hay resultados para estos filtros." : "No hay rutas para este establecimiento."}</p> : <ul className={workbench.list}>{results.map(route => <li key={route.id}>
          <button type="button" className={styles.routeRow} aria-label={`Ver ruta ${route.name}`} disabled={busy} onClick={event => open(event, route.id)}>
            <span>{route.name}</span><span>{route.approximateDistanceKm === null ? "Sin distancia" : `${number.format(route.approximateDistanceKm)} km`}</span>
            <span>{route.estimatedDurationMinutes === null ? "Sin duración" : `${number.format(route.estimatedDurationMinutes)} min`}</span><span>{difficulty[route.difficulty]}</span>
            <span className={styles.routeState}>{status[route.publicationStatus]} · <span className={route.responsibleEstablishmentId === null ? styles.secondary : styles.local}>{route.responsibleEstablishmentId === null ? "Gestión central" : "Gestión local"}</span></span><span className={styles.secondary}>ID {route.id}</span>
          </button></li>)}</ul>}
    </section>
    {selected === "new" && <AccountDialog eyebrow="Gestión de establecimientos" title="Crear ruta" titleId="create-route-title" opener={opener} pending={busy} onClose={close} wide="large">
      {blockedDialog && createPortal(blockedDialog, [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body)}
      <CreateRoute management key={revision} appearance={workbench} blocked={fileLocked} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onBusy={setCreateBusy} onDirty={setDirty}
        onCreated={route => { setDirty(false); setSelected(route.id); notify?.({ type: "success", message: "Ruta creada." }); setRevision(value => value + 1); }} onChecked={async () => { const result = await query.refetch(); if (result.isSuccess) { setDirty(false); setRevision(value => value + 1); } }} />
    </AccountDialog>}
    {selected && selected !== "new" && <AccountDialog eyebrow="Gestión de establecimientos" title="Gestión de ruta" titleId="managed-route-title" opener={opener} pending={busy} onClose={close} wide="large">
      {blockedDialog && createPortal(blockedDialog, [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body)}
      <RouteDetail key={selected} actor={actor} establishmentId={establishmentId} id={selected} onAccessError={onAccessError} onDirty={setDirty}
        galleryLocked={galleryLocked} onGalleryLock={setGalleryLocked} gpxLocked={gpxLocked} onGpxLock={setGpxLocked} editBusy={editBusy} onEditBusy={setEditBusy} pointsBusy={pointsBusy} onPointsBusy={setPointsBusy} />
    </AccountDialog>}
  </div>;
}

function RouteDetail({ actor, establishmentId, id, onAccessError, onDirty, galleryLocked, onGalleryLock, gpxLocked, onGpxLock, editBusy, onEditBusy, pointsBusy, onPointsBusy }) {
  const [secondary, setSecondary] = useState(null);
  const establishment = useQuery({ ...operationalOptions(actor.id, establishmentId), enabled: false });
  const notify = useNotification();
  const secondaryOpener = useRef(null);
  const dirtyParts = useRef({ general: false, points: false });
  function updateDirty(part, value) { dirtyParts.current[part] = value; onDirty(dirtyParts.current.general || dirtyParts.current.points); }
  function openSecondary(event, type) { secondaryOpener.current = event.currentTarget; setSecondary(type); }
  function closeSecondary() {
    if (pointsBusy || gpxLocked) return;
    if (secondary === "points" && dirtyParts.current.points && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    if (secondary === "points") updateDirty("points", false);
    setSecondary(null);
  }
  const query = useQuery(detailOptions(actor.id, establishmentId, id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  if (query.isPending) return <p role="status">Cargando detalle…</p>;
  if (query.isError && !query.data) return <section className={workbench.panel}><p role="alert">{query.error.status === 404 ? "La ruta no está disponible." : "No se ha podido cargar el detalle."}</p><button className={workbench.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></section>;
  const route = query.data;
  const editable = actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === establishmentId && route.responsibleEstablishmentId === establishmentId;
  const establishmentName = establishment.data?.tradeName ?? (establishment.isError ? "Establecimiento no disponible" : "Cargando establecimiento…");
  return <section className={workbench.panel}>
    <dl className={styles.routeMeta}>
      <div><dt>Estado</dt><dd>{status[route.publicationStatus]}</dd></div>
      <div><dt>Origen</dt><dd>{establishmentName}</dd></div>
      <div><dt>Responsabilidad</dt><dd>{route.responsibleEstablishmentId === null ? "Administración central" : establishmentName}</dd></div>
    </dl>
    <EditRoute management actor={actor} establishmentId={establishmentId} route={route} readOnly={!editable} disabled={galleryLocked || gpxLocked || pointsBusy} onBusy={onEditBusy} onAccessError={onAccessError} onDirty={value => updateDirty("general", value)} onClose={confirmed => { if (confirmed) notify?.({ type: "success", message: "Cambios guardados." }); }} onRefresh={() => query.refetch()}
      footerActions={<>
        <button type="button" className={styles.linkButton} disabled={galleryLocked || gpxLocked || editBusy} onClick={event => openSecondary(event, "points")}>{editable ? "Editar recorrido" : "Ver recorrido"}</button>
        <ManagedRouteGallery appearance={workbench} route={route} actor={actor} establishmentId={establishmentId} directEditor directViewer disabled={pointsBusy || editBusy || gpxLocked}
          onLockChange={onGalleryLock} onAccessError={onAccessError} />
        <button type="button" className={styles.linkButton} disabled={galleryLocked || pointsBusy || editBusy} onClick={event => openSecondary(event, "gpx")}>{editable ? "Gestionar GPX" : "Ver GPX"}</button>
      </>} />
    {secondary === "points" && <AccountDialog eyebrow="Gestión de establecimientos" title={editable ? "Editar recorrido" : "Ver recorrido"} titleId="route-points-title" opener={secondaryOpener} pending={pointsBusy} onClose={closeSecondary} wide={editable ? "large" : true}>
      {editable ? <PointsEditor compact key={id} points={route.points} routeId={id} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onRefresh={() => query.refetch()} published={route.publicationStatus === "published"} onDirty={value => updateDirty("points", value)} onClose={() => setSecondary(null)} onBusy={onPointsBusy} /> : <RouteItinerary points={route.points} pointClassName={itineraryStyles.point} />}
    </AccountDialog>}
    {secondary === "gpx" && <AccountDialog eyebrow="Gestión de establecimientos" title="Gestionar GPX" titleId="route-gpx-title" opener={secondaryOpener} pending={gpxLocked} onClose={closeSecondary}>
      <ManagedRouteGpx appearance={workbench} actor={actor} route={route} establishmentId={establishmentId} disabled={pointsBusy || editBusy || galleryLocked}
        onLockChange={onGpxLock} onAccessError={onAccessError} />
    </AccountDialog>}
  </section>;
}
