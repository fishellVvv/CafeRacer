import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useBlocker } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import RouteFacts from "../../routes/RouteFacts.jsx";
import RoutePoints from "../../routes/RoutePoints.jsx";
import PointsEditor from "./PointsEditor.jsx";
import { createManagedRoute, editManagedRoute, detailOptions, listOptions, routesKey } from "../managedRoutes.js";
import shared from "../../workspace.module.css";

const status = { unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" };
const initial = { name: "", difficulty: "", routeType: "", shortDescription: "", fullDescription: "", geographicArea: "", approximateDistanceKm: "", estimatedDurationMinutes: "", offroadPercentage: "" };
const labels = { name: "Nombre", shortDescription: "Descripción breve", fullDescription: "Descripción completa", geographicArea: "Zona geográfica", approximateDistanceKm: "Distancia aproximada (km)", estimatedDurationMinutes: "Duración estimada (min)", offroadPercentage: "Porcentaje offroad" };

function parseForm(values) {
  const numeric = ["approximateDistanceKm", "estimatedDurationMinutes", "offroadPercentage"];
  const data = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, numeric.includes(key) ? (value === "" ? null : Number(value)) : (value.trim() || (key === "name" || key === "difficulty" || key === "routeType" ? "" : null))]));
  if (!data.name || !data.difficulty || !data.routeType || numeric.some(key => data[key] !== null && !Number.isFinite(data[key])) ||
      (data.approximateDistanceKm !== null && (data.approximateDistanceKm < 0 || data.approximateDistanceKm > 99999999.99 || !/^\d+(?:\.\d{1,2})?$/u.test(values.approximateDistanceKm))) ||
      (data.estimatedDurationMinutes !== null && (!Number.isInteger(data.estimatedDurationMinutes) || data.estimatedDurationMinutes < 1 || data.estimatedDurationMinutes > 2147483647)) ||
      (data.offroadPercentage !== null && (data.offroadPercentage < 0 || data.offroadPercentage > 100))) return null;
  return data;
}

export default function ManagedRoutesPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Rutas del establecimiento" establishmentId={establecimientoId} accessLabel="a las rutas" showParkingLink={false}>
    {(actor, onAccessError) => <div className={shared.workspace}>
      <nav className={shared.navigation} aria-label="Gestión del establecimiento">
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/informacion`}>Información</Link>
        <Link className={shared.navLink} aria-current="page" to={`/gestion/establecimientos/${establecimientoId}/rutas`}>Rutas</Link>
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/aparcamiento`}>Aparcamiento</Link>
      </nav>
      <RoutesPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />
    </div>}
  </ParkingPage>;
}

function RoutesPanel({ actor, establishmentId, onAccessError }) {
  const query = useQuery(listOptions(actor.id, establishmentId)), denied = useParkingAccess(query.error, onAccessError);
  const [selected, setSelected] = useState(null), [revision, setRevision] = useState(0), [success, setSuccess] = useState(false), [dirty, setDirty] = useState(false);
  const blocker = useBlocker(dirty), stayButton = useRef(null);
  useEffect(() => { if (blocker.state === "blocked") stayButton.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty]);
  return <div>
    {blocker.state === "blocked" && <section role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" className={shared.confirmation}>
      <h2 id="unsaved-title">Cambios sin guardar</h2><p>¿Quieres seguir editando o descartar los cambios?</p>
      <button ref={stayButton} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} onClick={() => blocker.proceed()}>Descartar y salir</button>
    </section>}
    <p>Establecimiento <strong>{establishmentId}</strong></p>
    <section className={shared.panel}>
      <h2 className={shared.subtitle}>Rutas del establecimiento</h2>
      {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando rutas…</p> : query.isError ? <>
        <p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se han podido cargar las rutas."}</p>
        <button className={shared.secondary} type="button" onClick={() => query.refetch()}>Reintentar</button></> :
        !query.data.length ? <p>No hay rutas para este establecimiento.</p> : <ul className={shared.users}>{query.data.map(route => <li key={route.id}>
          <div className={shared.userSummary}><h3>{route.name}</h3><p>{status[route.publicationStatus]} · {route.responsibleEstablishmentId === null ? "Gestión central" : "Gestión del establecimiento"}</p><RouteFacts route={route} /></div>
          <button type="button" className={shared.secondary} onClick={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setDirty(false); setSelected(route.id); } }}>Ver ruta {route.name}</button>
        </li>)}</ul>}
    </section>
    {success && <p role="status" className={shared.success}>Ruta creada.</p>}
    {selected && <RouteDetail key={selected} actor={actor} establishmentId={establishmentId} id={selected} onAccessError={onAccessError} onDirty={setDirty} />}
    {actor.administrativeRole === "establishment_manager" && <CreateRoute key={revision} blocked={dirty} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError}
      onCreated={route => { setSelected(route.id); setSuccess(true); setRevision(value => value + 1); }} onChecked={async () => { const result = await query.refetch(); if (result.isSuccess) setRevision(value => value + 1); }} />}
  </div>;
}

function RouteDetail({ actor, establishmentId, id, onAccessError, onDirty }) {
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
    {actor.administrativeRole === "establishment_manager" && route.responsibleEstablishmentId === establishmentId && (editingPoints
      ? <PointsEditor key={id} points={route.points} routeId={id} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onRefresh={() => query.refetch()} published={route.publicationStatus === "published"} onDirty={value => updateDirty("points", value)} onClose={() => setEditingPoints(false)} />
      : <button type="button" className={shared.secondary} onClick={() => setEditingPoints(true)}>Editar recorrido</button>)}
    {saved && <p role="status" className={shared.success}>Cambios guardados.</p>}
    {actor.administrativeRole === "establishment_manager" && route.responsibleEstablishmentId === establishmentId && (editing
      ? <EditRoute actor={actor} establishmentId={establishmentId} route={route} onAccessError={onAccessError} onDirty={value => updateDirty("general", value)} onClose={(confirmed = false) => { setEditing(false); updateDirty("general", false); if (confirmed) setSaved(true); }} onRefresh={() => query.refetch()} />
      : <button type="button" className={shared.secondary} onClick={() => setEditing(true)}>Editar datos generales</button>)}
  </section>;
}

function CreateRoute({ actor, establishmentId, onAccessError, onCreated, onChecked, blocked }) {
  const client = useQueryClient(), [values, setValues] = useState(initial), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState("");
  const busy = useRef(false), request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  async function submit(event) {
    event.preventDefault(); if (busy.current || uncertain) return;
    const data = parseForm(values);
    if (!data) { setMessage("Revisa los campos obligatorios y los valores numéricos."); return; }
    busy.current = true; setPending(true); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const route = await createManagedRoute(establishmentId, data, { signal: controller.signal, csrfToken });
      if (!current()) return;
      await client.invalidateQueries({ queryKey: routesKey(actor.id, establishmentId) });
      if (current()) onCreated(route);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain));
      setMessage(error.uncertain ? "No se ha podido confirmar la creación. Consulta el listado antes de volver a intentarlo." : error.status === 422 ? "Los datos no son válidos. Revisa el formulario." : "No se ha podido crear la ruta.");
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  async function check() {
    await onChecked();
  }
  return <section className={shared.panel}><h2 className={shared.subtitle}>Crear ruta</h2>
    <p>El recorrido se incorporará posteriormente mediante la edición de puntos.</p>
    {message && <p role="alert" className={shared.error}>{message}</p>}
    {uncertain && <button type="button" className={shared.secondary} onClick={check}>Consultar listado</button>}
    <form onSubmit={submit}><fieldset className={shared.fields} disabled={pending || uncertain || blocked}><legend>Datos de la ruta</legend>
      {Object.entries(labels).map(([key, label]) => <div className={shared.field} key={key}><label htmlFor={`route-${key}`}>{label}</label><input id={`route-${key}`} value={values[key]} required={key === "name"} onChange={event => setValues(old => ({ ...old, [key]: event.target.value }))} /></div>)}
      <div className={shared.field}><label htmlFor="route-difficulty">Dificultad</label><select id="route-difficulty" required value={values.difficulty} onChange={event => setValues(old => ({ ...old, difficulty: event.target.value }))}><option value="">Selecciona</option><option value="easy">Fácil</option><option value="medium">Media</option><option value="difficult">Difícil</option></select></div>
      <div className={shared.field}><label htmlFor="route-type">Tipo de recorrido</label><select id="route-type" required value={values.routeType} onChange={event => setValues(old => ({ ...old, routeType: event.target.value }))}><option value="">Selecciona</option><option value="linear">Lineal</option><option value="circular">Circular</option></select></div>
    </fieldset><button className={shared.button} type="submit" disabled={pending || uncertain || blocked}>{pending ? "Creando…" : "Crear ruta"}</button></form>
  </section>;
}

function EditRoute({ actor, establishmentId, route, onAccessError, onDirty, onClose, onRefresh }) {
  const [baseline, setBaseline] = useState(route), [recovered, setRecovered] = useState(null);
  const client = useQueryClient(), [values, setValues] = useState(() => Object.fromEntries(Object.keys(initial).map(key => [key, baseline[key] == null ? "" : String(baseline[key])])));
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState(""), [fieldErrors, setFieldErrors] = useState({});
  const busy = useRef(false), request = useRef(null); useEffect(() => () => request.current?.abort(), []);
  function change(key, value) { const next = { ...values, [key]: value }; setValues(next); onDirty(Object.keys(next).some(field => next[field] !== (baseline[field] == null ? "" : String(baseline[field])))); }
  async function save(event) {
    event.preventDefault(); if (busy.current || uncertain) return;
    const data = parseForm(values);
    if (!data) { setMessage("Revisa los campos obligatorios y los valores numéricos."); return; }
    const changes = Object.fromEntries(Object.entries(data).filter(([key, value]) => value !== baseline[key]));
    if (!Object.keys(changes).length) { setMessage("No hay cambios que guardar."); return; }
    busy.current = true; setPending(true); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const updated = await editManagedRoute(establishmentId, route.id, changes, { csrfToken, signal: controller.signal });
      if (!current()) return; client.setQueryData([...routesKey(actor.id, establishmentId), route.id], updated);
      await client.invalidateQueries({ queryKey: routesKey(actor.id, establishmentId), exact: true }); if (current()) onClose(true);
    } catch (error) {
      if (!current()) return; if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setFieldErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain)); setMessage(error.uncertain ? "No se ha podido confirmar el cambio. Consulta el detalle antes de continuar." : error.status === 409 ? "Las características están protegidas por reservas confirmadas de una salida no finalizada." : error.status === 404 ? "La ruta ya no está disponible." : error.status === 422 ? "Los datos no son válidos. Revisa el formulario." : "No se ha podido guardar la ruta.");
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  return <section><h3>Editar datos generales</h3>{message && <p role="alert" className={shared.error}>{message}</p>}
    {uncertain && <button type="button" className={shared.secondary} onClick={async () => { const result = await onRefresh(); if (result.isSuccess) setRecovered(result.data); else setMessage("No se ha podido consultar el detalle. Inténtalo de nuevo."); }}>Consultar detalle</button>}
    {recovered && <section className={shared.confirmation}><h4>Valores persistidos</h4><dl>{Object.keys(initial).map(key => <div key={key}><dt>{labels[key] ?? (key === "difficulty" ? "Dificultad" : "Tipo de recorrido")}</dt><dd>{recovered[key] == null ? "Sin indicar" : String(recovered[key])}</dd></div>)}</dl><button type="button" className={shared.secondary} onClick={() => { setBaseline(recovered); setRecovered(null); setUncertain(false); setMessage(""); }}>Conservar borrador</button><button type="button" className={shared.secondary} onClick={() => onClose()}>Descartar borrador</button></section>}
    <form onSubmit={save}><fieldset className={shared.fields} disabled={pending || uncertain}><legend>Datos generales</legend>
      {Object.entries(labels).map(([key, label]) => <div className={shared.field} key={key}><label htmlFor={`edit-route-${key}`}>{label}</label><input id={`edit-route-${key}`} value={values[key]} required={key === "name"} aria-invalid={Boolean(fieldErrors[key])} aria-describedby={fieldErrors[key] ? `edit-error-${key}` : undefined} onChange={event => change(key, event.target.value)} />{fieldErrors[key] && <p id={`edit-error-${key}`} className={shared.fieldError}>{fieldErrors[key]}</p>}</div>)}
      <div className={shared.field}><label htmlFor="edit-route-difficulty">Dificultad</label><select id="edit-route-difficulty" aria-invalid={Boolean(fieldErrors.difficulty)} aria-describedby={fieldErrors.difficulty ? "edit-error-difficulty" : undefined} value={values.difficulty} onChange={event => change("difficulty", event.target.value)}><option value="easy">Fácil</option><option value="medium">Media</option><option value="difficult">Difícil</option></select>{fieldErrors.difficulty && <p id="edit-error-difficulty" className={shared.fieldError}>{fieldErrors.difficulty}</p>}</div>
      <div className={shared.field}><label htmlFor="edit-route-type">Tipo de recorrido</label><select id="edit-route-type" aria-invalid={Boolean(fieldErrors.routeType)} aria-describedby={fieldErrors.routeType ? "edit-error-routeType" : undefined} value={values.routeType} onChange={event => change("routeType", event.target.value)}><option value="linear">Lineal</option><option value="circular">Circular</option></select>{fieldErrors.routeType && <p id="edit-error-routeType" className={shared.fieldError}>{fieldErrors.routeType}</p>}</div>
    </fieldset><div className={shared.actions}><button className={shared.button} disabled={pending || uncertain}>{pending ? "Guardando…" : "Guardar cambios"}</button><button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={() => { if (!Object.keys(values).some(key => values[key] !== (baseline[key] == null ? "" : String(baseline[key]))) || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) onClose(); }}>Cancelar</button></div></form></section>;
}
