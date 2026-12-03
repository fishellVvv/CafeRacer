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
import RouteItinerary from "../../routes/RouteItinerary.jsx";
import itinerary from "../../management/ManagedRidesPage/RideRouteItinerary.module.css";
import AccountDialog from "../../account/AccountDialog.jsx";
import workbench from "../../management/workbench.module.css";
import toolbar from "../../management/ActivityFilters.module.css";
import admin from "../adminWorkbench.module.css";
import ManagedRouteGpx from "../../routes/ManagedRouteGpx/ManagedRouteGpx.jsx";
import ManagedRouteGallery from "../../routes/ManagedRouteGallery/ManagedRouteGallery.jsx";
import shared from "../../workspace.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const status = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
const difficulty = { easy: "Fácil", medium: "Media", difficult: "Difícil" };
const responsibility = route => route.responsibleEstablishmentId === null ? "Administración central" : `Establecimiento ${route.responsibleEstablishmentId}`;

export default function AdminRoutesPage() {
  return <AdminPage title="Administración de rutas">{(actor, onAccessError) =>
    <RoutesPanel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}

function RoutesPanel({ actor, onAccessError }) {
  const notify = useNotification();
  const query = useQuery(listOptions(actor.id, null)), denied = useParkingAccess(query.error, onAccessError);
  const [selected, setSelected] = useState(null), [dirty, setDirty] = useState(false);
  const [transitionBusy, setTransitionBusy] = useState(false), [publicationBlocked, setPublicationBlocked] = useState(false);
  const [galleryLocked, setGalleryLocked] = useState(false), [gpxLocked, setGpxLocked] = useState(false);
  const [createBusy, setCreateBusy] = useState(false), [editBusy, setEditBusy] = useState(false), [pointsBusy, setPointsBusy] = useState(false);
  const [search, setSearch] = useState(""), [filter, setFilter] = useState("");
  const opener = useRef(null), listHeading = useRef(null), navigationOpener = useRef(null);
  const fileLocked = galleryLocked || gpxLocked;
  const busy = transitionBusy || publicationBlocked || fileLocked || createBusy || editBusy || pointsBusy;
  const routes = query.data?.filter(route => (!filter || route.publicationStatus === filter) &&
    route.name.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es")));
  function open(event, id) { opener.current = event.currentTarget; setSelected(id); }
  function close() {
    if (busy || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?"))) return;
    setDirty(false); setSelected(null);
  }
  const blocker = useBlocker(dirty || busy), stay = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  return <div>

    <section className={workbench.panel} aria-labelledby="admin-route-list">
      <h2 id="admin-route-list" ref={listHeading} tabIndex={-1} className={workbench.subtitle}>Todas las rutas</h2>
      <div className={admin.filters}>
        <div className={shared.field}><label htmlFor="admin-route-search">Buscar por nombre</label>
          <input id="admin-route-search" type="search" value={search} onChange={event => setSearch(event.target.value)} /></div>
        <div className={shared.field}><label htmlFor="admin-route-state">Estado</label>
          <select id="admin-route-state" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">Todos</option>{Object.entries(status).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></div>
        <button type="button" className={workbench.button + " " + toolbar.create} disabled={busy || denied} onClick={event => open(event, "new")}>Crear ruta</button>
      </div>
      {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando rutas…</p> : query.isError ? <>
        <p role="alert" className={shared.error}>No se han podido cargar las rutas.</p><button type="button" className={workbench.secondary} onClick={() => query.refetch()}>Reintentar</button></>
        : !routes.length ? <p>{query.data.length ? "No hay rutas que coincidan con los filtros." : "No hay rutas registradas."}</p> : <ul className={admin.list}>{routes.map(route => <li key={route.id}>
          <button type="button" className={admin.row} aria-label={"Ver ruta " + route.name} disabled={busy} onClick={event => open(event, route.id)}>
            <strong>{route.name}</strong>
            <span>{route.approximateDistanceKm == null ? "Sin distancia" : route.approximateDistanceKm + " km"} · {route.estimatedDurationMinutes == null ? "Sin duración" : route.estimatedDurationMinutes + " min"}<br />
              {difficulty[route.difficulty]} · {route.routeType === "circular" ? "Circular" : "Lineal"} · {route.hasGpx ? "GPX disponible" : "Sin GPX"}
              {route.geographicArea && <><br />{route.geographicArea}</>}
              {route.offroadPercentage != null && <> · {route.offroadPercentage} % offroad</>}</span>
            <span>{status[route.publicationStatus]}<br />Origen: {route.originEstablishmentId ?? "central"} · {responsibility(route)} · ID {route.id}</span>
          </button>
        </li>)}</ul>}
    </section>
    {selected && !denied && <AccountDialog eyebrow="Administración general" title={selected === "new" ? "Crear ruta" : "Gestión de ruta"}
      titleId="admin-route-dialog" opener={opener} fallbackFocus={listHeading} pending={busy} onClose={close} wide="large">
      {selected === "new" ? <CreateRoute management appearance={workbench} actor={actor} establishmentId={null} onAccessError={onAccessError}
        onBusy={setCreateBusy} onDirty={setDirty}
        onCreated={route => { setDirty(false); setSelected(route.id); notify?.({ type: "success", message: "Ruta creada." }); }}
        onChecked={async () => { const result = await query.refetch(); if (result.isSuccess) { setDirty(false); setSelected(null); } }} />
      : <Detail key={selected} actor={actor} id={selected} onAccessError={onAccessError} onDirty={setDirty} dirty={dirty}
        transitionBusy={transitionBusy} onBusy={setTransitionBusy} publicationBlocked={publicationBlocked} onPublicationBlock={setPublicationBlocked}
        galleryLocked={galleryLocked} onGalleryLock={setGalleryLocked} gpxLocked={gpxLocked} onGpxLock={setGpxLocked}
        editBusy={editBusy} onEditBusy={setEditBusy} pointsBusy={pointsBusy} onPointsBusy={setPointsBusy} />}
    </AccountDialog>}
    {blocker.state === "blocked" && <AccountDialog eyebrow="Administración general" title="Confirmar navegación" titleId="route-navigation-dialog"
      opener={navigationOpener} onClose={() => blocker.reset()}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="admin-unsaved" className={admin.content}>
      <h2 id="admin-unsaved">{gpxLocked ? "Operación GPX pendiente" : galleryLocked ? "Operación de imágenes pendiente" : busy ? "Operación en curso" : "Cambios sin guardar"}</h2>
      <p>{gpxLocked ? "Consulta o completa la operación GPX antes de salir." : galleryLocked ? "Consulta o completa la operación de imágenes antes de salir." : busy ? "Espera a que termine la operación." : "¿Quieres seguir editando o descartar los cambios?"}</p>
      <button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button></section></AccountDialog>}
  </div>;
}

function Detail({ actor, id, onAccessError, onDirty, dirty, onBusy, transitionBusy, publicationBlocked, onPublicationBlock,
  galleryLocked, onGalleryLock, gpxLocked, onGpxLock, editBusy, onEditBusy, pointsBusy, onPointsBusy }) {
  const [secondary, setSecondary] = useState(null);
  const notify = useNotification();
  const opener = useRef(null), dirtyParts = useRef({ general: false, points: false });
  function updateDirty(part, value) { dirtyParts.current[part] = value; onDirty(dirtyParts.current.general || dirtyParts.current.points); }
  function openSecondary(event, type) { opener.current = event.currentTarget; setSecondary(type); }
  function closeSecondary() {
    if (pointsBusy || gpxLocked) return;
    if (secondary === "points" && dirtyParts.current.points && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    if (secondary === "points") updateDirty("points", false);
    setSecondary(null);
  }
  const query = useQuery(detailOptions(actor.id, null, id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  if (query.isPending) return <p role="status">Cargando detalle…</p>;
  if (query.isError && !query.data) return <div className={admin.content}><p role="alert">{query.error.status === 404 ? "La ruta no está disponible." : "No se ha podido cargar el detalle."}</p><button type="button" className={workbench.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></div>;
  const route = query.data;
  const blocked = transitionBusy || publicationBlocked || galleryLocked || gpxLocked || editBusy || pointsBusy;
  return <section className={admin.content} aria-label={route.name}>
    <dl className={admin.fields}>
      <div><dt>Estado</dt><dd>{status[route.publicationStatus]}</dd></div>
      <div><dt>Origen</dt><dd>{route.originEstablishmentId ?? "Central"}</dd></div>
      <div><dt>Responsabilidad</dt><dd>{responsibility(route)}</dd></div>
    </dl>
    <EditRoute management actor={actor} establishmentId={null} route={route}
      disabled={galleryLocked || gpxLocked || pointsBusy || transitionBusy || publicationBlocked} onBusy={onEditBusy}
      onAccessError={onAccessError} onDirty={value => updateDirty("general", value)} onRefresh={() => query.refetch()}
      onClose={confirmed => { if (confirmed) notify?.({ type: "success", message: "Cambios guardados." }); }}
      footerActions={<>
        <button type="button" className={admin.link} disabled={blocked} onClick={event => openSecondary(event, "points")}>Editar recorrido</button>
        <ManagedRouteGallery appearance={workbench} route={route} actor={actor} establishmentId={null} directEditor
          disabled={editBusy || pointsBusy || gpxLocked || transitionBusy || publicationBlocked} onLockChange={onGalleryLock} onAccessError={onAccessError} />
        <button type="button" className={admin.link} disabled={blocked} onClick={event => openSecondary(event, "gpx")}>Gestionar GPX</button>
      </>} />
    <div className={admin.actions}>
      <button type="button" className={admin.link} disabled={blocked} onClick={event => openSecondary(event, "itinerary")}>Ver recorrido</button>
      <PublicationActions key={id} route={route} actor={actor} dirty={dirty || galleryLocked || gpxLocked || editBusy || pointsBusy}
        onAccessError={onAccessError} onRefresh={() => query.refetch()} onBusy={onBusy} onFileBlock={onPublicationBlock} />
    </div>
    {secondary === "points" && <AccountDialog eyebrow="Administración general" title="Editar recorrido" titleId="admin-route-points"
      opener={opener} pending={pointsBusy} onClose={closeSecondary} wide="large">
      <PointsEditor embedded points={route.points} routeId={id} actor={actor} establishmentId={null} published={route.publicationStatus === "published"}
        onAccessError={onAccessError} onRefresh={() => query.refetch()} onDirty={value => updateDirty("points", value)}
        onClose={() => setSecondary(null)} onBusy={onPointsBusy} />
    </AccountDialog>}
    {secondary === "itinerary" && <AccountDialog eyebrow="Administración general" title="Ver recorrido" titleId="admin-route-itinerary"
      opener={opener} onClose={closeSecondary} wide>
      <RouteItinerary points={route.points} pointClassName={itinerary.point} />
    </AccountDialog>}
    {secondary === "gpx" && <AccountDialog eyebrow="Administración general" title="Gestionar GPX" titleId="admin-route-gpx"
      opener={opener} pending={gpxLocked} onClose={closeSecondary}>
      <ManagedRouteGpx appearance={workbench} actor={actor} route={route} establishmentId={null}
        onLockChange={onGpxLock} onAccessError={onAccessError} />
    </AccountDialog>}

  </section>;
}
