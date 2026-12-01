import workbench from "../workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { getSession, sessionKey } from "../../auth/session.js";
import { adminEstablishmentsOptions } from "../../establishments/administration.js";
import { formatParkingTime, madridInstants, offsetLabel, parkingInputTime } from "../../parking/dates.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { getRoute, getRoutes } from "../../routes/routes.js";
import { detailOptions as routeDetailOptions, listOptions as routeListOptions } from "../managedRoutes.js";
import { saveRide } from "../managedRides.js";
import shared from "../../workspace.module.css";
import layout from "../ActivityDetails.module.css";
import ActivityStatusFields from "../ActivityStatusFields.jsx";
import { coordinatedActivitySave } from "../coordinatedActivitySave.js";
import UnavailableActivityField from "../UnavailableActivityField.jsx";
import RideRouteItinerary from "./RideRouteItinerary.jsx";

const times = [["startsAt", "Inicio"], ["expectedEndAt", "Fin previsto"], ["registrationStartsAt", "Apertura de inscripción"], ["registrationEndsAt", "Cierre de inscripción"]];
const texts = [["title", "Título"], ["description", "Descripción"], ["participationConditions", "Condiciones de participación"], ["meetingPoint", "Punto de encuentro"]];
const initial = (ride, id) => ({ title: ride?.title ?? "", description: ride?.description ?? "", participationConditions: ride?.participationConditions ?? "",
  meetingPoint: ride?.meetingPoint ?? "", routeId: ride?.route.id ?? "",
  startsAt: ride ? parkingInputTime(ride.startsAt) : "", expectedEndAt: ride ? parkingInputTime(ride.expectedEndAt) : "",
  registrationStartsAt: ride ? parkingInputTime(ride.registrationStartsAt) : "", registrationEndsAt: ride ? parkingInputTime(ride.registrationEndsAt) : "",
  capacity: ride ? String(ride.capacity) : "", creditCost: ride ? String(ride.creditCost) : "", establishmentId: id });
const complete = points => points.length >= 2 && points[0].role === "departure" && points.at(-1).role === "arrival" &&
  points.filter(point => point.role === "departure").length === 1 && points.filter(point => point.role === "arrival").length === 1;

export default function RideForm({ actor, establishmentId, ride = null, onAccessError, onDirty, onBusy, onSaved, onClose, onRefresh, onCloseGuard, onCanSave, routeDetails, inline = false, management = false }) {
  const client = useQueryClient(), admin = actor.administrativeRole === "general_administrator", [baseline, setBaseline] = useState(ride),
    [values, setValues] = useState(() => initial(ride, establishmentId)), [occurrences, setOccurrences] = useState(() => Object.fromEntries(times.map(([key]) => [key, ride?.[key] ?? ""]))),
    [errors, setErrors] = useState({}), [message, setMessage] = useState(""), [pending, setPending] = useState(false),
    [uncertain, setUncertain] = useState(false), [recovered, setRecovered] = useState(null), [checked, setChecked] = useState(false);
  const request = useRef(null), busy = useRef(false);
  const [published, setPublished] = useState(() => ride?.publicationStatus === "published"), [cancelled, setCancelled] = useState(() => Boolean(ride?.cancelled));
  const stateChanged = Boolean(baseline && (published !== (baseline.publicationStatus === "published") || cancelled !== baseline.cancelled));
  const destinations = useQuery({ ...adminEstablishmentsOptions(actor.id), enabled: admin && Boolean(ride) });
  const publicRoutes = useQuery({ queryKey: ["routes", "list"], queryFn: getRoutes, retry: false, staleTime: 60000 });
  const managedRoutes = useQuery(routeListOptions(actor.id, admin ? null : establishmentId));
  const denied = useParkingAccess(destinations.error || managedRoutes.error, onAccessError);
  const choices = new Map();
  for (const item of publicRoutes.data?.items ?? []) choices.set(item.id, { ...item, source: "public" });
  for (const item of managedRoutes.data ?? []) {
    if (item.publicationStatus === "published") continue;
    if (item.responsibleEstablishmentId === values.establishmentId || (admin && item.responsibleEstablishmentId === null))
      choices.set(item.id, { ...item, source: "private" });
  }
  const associationChanged = !baseline || values.routeId !== baseline.route.id || values.establishmentId !== establishmentId;
  const selected = choices.get(values.routeId);
  const publicDetail = useQuery({ queryKey: ["routes", "detail", values.routeId], queryFn: ({ signal }) => getRoute(values.routeId, { signal }),
    enabled: Boolean(associationChanged && selected?.source === "public"), retry: false, refetchOnWindowFocus: false });
  const privateDetail = useQuery({ ...routeDetailOptions(actor.id, admin ? null : establishmentId, values.routeId),
    enabled: Boolean(associationChanged && selected?.source === "private") });
  const routeDetail = selected?.source === "public" ? publicDetail : privateDetail;
  const routeDenied = useParkingAccess(privateDetail.error, onAccessError);
  useEffect(() => {
    if (!management) return;
    const changed = JSON.stringify(values) !== JSON.stringify(initial(baseline, establishmentId)) || stateChanged || times.some(([key]) => baseline?.[key] && occurrences[key] && Date.parse(occurrences[key]) !== Date.parse(baseline[key]));
    const instants = times.map(([key]) => { const choices = madridInstants(values[key]); return choices.length === 1 ? choices[0] : choices.find(value => Date.parse(value) === Date.parse(occurrences[key])); });
    const validTimes = instants.every(Boolean) && Date.parse(instants[1]) > Date.parse(instants[0]) && Date.parse(instants[2]) < Date.parse(instants[3]) && Date.parse(instants[3]) <= Date.parse(instants[0]);
    const validNumbers = ["capacity", "creditCost"].every(key => /^\d+$/u.test(values[key]) && Number(values[key]) >= (key === "capacity" ? 1 : 0) && Number(values[key]) <= 2147483647);
    const validRoute = !associationChanged || (selected && !routeDetail.isPending && !routeDetail.isError && routeDetail.data && complete(routeDetail.data.points));
    const confirmed = baseline && baseline.availablePlaces < baseline.capacity, original = initial(baseline, establishmentId);
    const validProtection = !confirmed || (["startsAt", "expectedEndAt", "meetingPoint", "routeId", "creditCost", "establishmentId"].every(key => values[key] === original[key]) && Number(values.capacity) >= baseline.capacity - baseline.availablePlaces);
    const valid = [values.title, values.meetingPoint].every(value => value.trim() && !value.includes("\0")) && [values.description, values.participationConditions].every(value => !value.includes("\0")) && validTimes && validNumbers && validRoute && validProtection && (!admin || values.establishmentId === establishmentId || destinations.data?.items.some(item => item.id === values.establishmentId));
    onDirty(changed); onCanSave?.(Boolean(changed && valid && !pending && !uncertain));
  }, [management, values, baseline, establishmentId, stateChanged, occurrences, associationChanged, selected, routeDetail.isPending, routeDetail.isError, routeDetail.data, admin, destinations.data, pending, uncertain, onDirty, onCanSave]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onCloseGuard?.(pending || uncertain); return () => onCloseGuard?.(false); }, [pending, uncertain, onCloseGuard]);
  function change(key, value) {
    const next = { ...values, [key]: value }; setValues(next); setErrors(previous => ({ ...previous, [key]: undefined }));
    if (times.some(([name]) => name === key)) setOccurrences(previous => ({ ...previous, [key]: "" }));
    onDirty(JSON.stringify(next) !== JSON.stringify(initial(baseline, establishmentId))); setMessage("");
  }
  async function submit(e) {
    e.preventDefault(); if (busy.current || uncertain) return;
    const issues = {}, data = { title: values.title, description: values.description.trim() ? values.description : null,
      participationConditions: values.participationConditions.trim() ? values.participationConditions : null, meetingPoint: values.meetingPoint, routeId: values.routeId };
    for (const key of ["title", "meetingPoint"]) if (!values[key].trim() || values[key].includes("\0")) issues[key] = "Este campo es obligatorio.";
    for (const key of ["description", "participationConditions"]) if (values[key].includes("\0")) issues[key] = "Revisa este campo.";
    for (const [key] of times) {
      const candidates = madridInstants(values[key]);
      const chosen = candidates.length === 1 ? candidates[0] : candidates.find(value => value === occurrences[key] ||
        (baseline?.[key] && values[key] === parkingInputTime(baseline[key]) && Date.parse(value) === Date.parse(occurrences[key])));
      if (!chosen) issues[key] = candidates.length > 1 ? "Esta hora se repite. Selecciona una ocurrencia." : "Introduce una fecha válida que exista en Europe/Madrid.";
      else data[key] = baseline?.[key] && values[key] === parkingInputTime(baseline[key]) && Date.parse(chosen) === Date.parse(baseline[key]) ? baseline[key] : chosen;
    }
    for (const key of ["capacity", "creditCost"]) {
      const number = Number(values[key]);
      if (!/^\d+$/u.test(values[key]) || !Number.isInteger(number) || number < (key === "capacity" ? 1 : 0) || number > 2147483647) issues[key] = "Introduce un entero válido.";
      else data[key] = number;
    }
    if (data.startsAt && data.expectedEndAt && Date.parse(data.expectedEndAt) <= Date.parse(data.startsAt)) issues.expectedEndAt = "El fin debe ser posterior al inicio.";
    if (data.registrationStartsAt && data.registrationEndsAt && (Date.parse(data.registrationStartsAt) >= Date.parse(data.registrationEndsAt) || Date.parse(data.registrationEndsAt) > Date.parse(data.startsAt))) issues.registrationEndsAt = "El cierre debe ser posterior a la apertura y no posterior al inicio.";
    if (associationChanged && (!selected || routeDetail.isPending || routeDetail.isError || !routeDetail.data || !complete(routeDetail.data.points)))
      issues.routeId = "Selecciona una ruta autorizada con recorrido completo y espera su comprobación.";
    if (admin && baseline && values.establishmentId !== establishmentId) {
      if (!destinations.data?.items.some(item => item.id === values.establishmentId)) issues.establishmentId = "Selecciona un establecimiento válido.";
      else data.establishmentId = values.establishmentId;
    }
    if (Object.keys(issues).length) { setErrors(issues); setMessage("Revisa los campos indicados."); return; }
    const changes = baseline ? Object.fromEntries(Object.entries(data).filter(([key, value]) => value !== (key === "routeId" ? baseline.route.id : baseline[key]))) : data;
    if (!Object.keys(changes).length && !(management && stateChanged)) { setMessage("No hay cambios que guardar."); return; }
    if (management && baseline && published !== (baseline.publicationStatus === "published") && !window.confirm(published ? "¿Confirmas la publicación de la actividad?" : "¿Confirmas la retirada? Puede rechazarse si hay reservas futuras confirmadas; no cancela reservas ni devuelve créditos.")) return;
    if (management && baseline && cancelled && !baseline.cancelled && !window.confirm("La cancelación es irreversible: cancela las reservas confirmadas y devuelve los créditos correspondientes. No cambia la publicación y la ruta asociada se conserva. ¿Confirmas la cancelación?")) return;
    busy.current = true; onBusy(true); setPending(true); setErrors({}); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try { const token = await getCsrf({ signal: controller.signal }); const result = management && baseline ? await coordinatedActivitySave({ activity: baseline, changes, published, cancelled, token, signal: controller.signal }) : await saveRide(establishmentId, baseline?.id, changes, token, controller.signal); if (current()) await onSaved(result); }
    catch (error) {
      if (!current()) return;
      if (error.status === 401) { await onAccessError(error.status, source); return; }
      if (error.status === 403) {
        try {
          const session = await getSession({ signal: controller.signal });
          if (!session.authenticated) { await onAccessError(401, source); return; }
          if (session.user.id !== actor.id || session.user.administrativeRole !== actor.administrativeRole ||
            session.user.managedEstablishmentId !== actor.managedEstablishmentId) { await onAccessError(403, source); return; }
          if (!error.completedOperations?.length) { setMessage("No se ha autorizado la operación o la ruta ya no es elegible. Comprueba la selección y vuelve a consultar las rutas."); return; }
        } catch { if (current()) { if (error.completedOperations?.length) { setUncertain(true); setMessage(`Se completaron: ${error.completedOperations.join(", ")}. No se ha podido verificar el acceso; consulta el estado antes de continuar.`); } else setMessage("No se ha podido verificar el acceso. Conserva el borrador y vuelve a intentarlo."); } return; }
      }
      const partial = Boolean(error.completedOperations?.length); setErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain || partial));
      setMessage(partial ? `Se completaron: ${error.completedOperations.join(", ")}. La operación de ${error.failedOperation} ${error.uncertain ? "tiene un resultado incierto" : "ha fallado"}; no se ejecutaron las posteriores. Consulta el estado antes de continuar.` : error.uncertain ? "No se conoce el resultado. Consulta el estado antes de decidir si vuelves a enviar." : error.status === 409 ? `La operación de ${error.failedOperation ?? "guardado"} no está permitida por el estado, las reservas confirmadas o la ruta.` : error.status === 404 ? "La salida no está disponible en este establecimiento." : error.status === 422 ? "El servidor ha rechazado los datos. Revisa el formulario." : "No se ha podido guardar la salida.");
    } finally { busy.current = false; if (!controller.signal.aborted) { setPending(false); onBusy(false); } }
  }
  if (denied || routeDenied) return <p role="status">Actualizando el acceso…</p>;
  return <section className={inline ? layout.inlineForm : workbench.panel} aria-busy={pending}>{!inline && <h3>{baseline ? "Editar salida" : "Crear salida"}</h3>}
    {message && <p role="alert" className={shared.error}>{message}</p>}
    {uncertain && <button type="button" className={workbench.secondary} onClick={async () => { const result = await onRefresh(baseline && admin ? values.establishmentId : undefined); if (result.isSuccess) { setRecovered(result.data); setChecked(true); } else setMessage("No se ha podido consultar el estado. Inténtalo de nuevo."); }}>Consultar estado actual</button>}
    {checked && <section className={shared.confirmation}><h4>Estado persistido</h4>{baseline ? <><p>Título: {recovered.title}</p><p>Ruta: {recovered.route.name}</p><p>Encuentro: {recovered.meetingPoint}</p>
        <p>Descripción: {recovered.description ?? "Sin indicar"}</p><p>Condiciones: {recovered.participationConditions ?? "Sin indicar"}</p>
        <p>Inicio: {formatParkingTime(recovered.startsAt)} · Fin: {formatParkingTime(recovered.expectedEndAt)}</p>
        <p>Inscripción: {formatParkingTime(recovered.registrationStartsAt)} — {formatParkingTime(recovered.registrationEndsAt)}</p>
        <p>Capacidad: {recovered.capacity} · Coste: {recovered.creditCost} créditos</p></> : <p>Consulta el listado actualizado antes de decidir si intentas crear otra salida.</p>}
      {baseline && recovered?.establishmentId !== establishmentId ? <button type="button" className={workbench.secondary} onClick={() => onSaved(recovered)}>Ir al establecimiento de destino</button> :
        <button type="button" className={workbench.secondary} onClick={() => { if (baseline && recovered) { setBaseline(recovered); onDirty(JSON.stringify(values) !== JSON.stringify(initial(recovered, establishmentId))); } setUncertain(false); setChecked(false); setMessage(""); }}>Conservar borrador</button>}
      <button type="button" className={workbench.secondary} onClick={onClose}>Descartar borrador</button></section>}
    <form id={inline ? "ride-edit-form" : undefined} noValidate onSubmit={submit}><div className={inline ? layout.editGrid : undefined}><fieldset className={shared.fields} disabled={pending || uncertain}><legend>Descripción y ruta</legend>
      {texts.map(([key, label]) => <div className={shared.field} key={key}><label htmlFor={`ride-${key}`}>{label}</label>
        {key === "description" ? <textarea id={`ride-${key}`} value={values[key]} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `ride-${key}-error` : undefined} onChange={e => change(key, e.target.value)} /> :
          <input id={`ride-${key}`} value={values[key]} required={key === "title" || key === "meetingPoint"} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `ride-${key}-error` : undefined} onChange={e => change(key, e.target.value)} />}
        {errors[key] && <p className={shared.fieldError} id={`ride-${key}-error`}>{errors[key]}</p>}</div>)}
      <div className={shared.field}><label htmlFor="ride-route">Ruta asociada</label>
        {(publicRoutes.isPending || managedRoutes.isPending) && <p role="status">Cargando rutas…</p>}
        {(publicRoutes.isError || managedRoutes.isError) && <><p role="alert">No se han podido cargar las rutas. Puedes conservar la asociación actual.</p><button type="button" className={workbench.secondary} onClick={() => { void publicRoutes.refetch(); void managedRoutes.refetch(); }}>Reintentar rutas</button></>}
        <select id="ride-route" value={values.routeId} aria-invalid={Boolean(errors.routeId)} aria-describedby={errors.routeId ? "ride-route-error" : undefined} onChange={e => change("routeId", e.target.value)}>
          <option value="">Selecciona una ruta</option>{baseline && !choices.has(baseline.route.id) && <option value={baseline.route.id}>{baseline.route.name} · asociación actual</option>}
          {[...choices.values()].map(item => <option key={item.id} value={item.id}>{item.name} · {item.source === "public" ? "Publicada" : item.responsibleEstablishmentId === null ? "Gestión central" : "Gestión local"}</option>)}
        </select>
        {associationChanged && selected && routeDetail.isFetching && <p role="status">Comprobando recorrido…</p>}
        {associationChanged && selected && routeDetail.isError && <><p role="alert">No se ha podido comprobar la ruta.</p><button type="button" className={workbench.secondary} onClick={() => routeDetail.refetch()}>Reintentar recorrido</button></>}
        {associationChanged && selected && routeDetail.data && <p>{complete(routeDetail.data.points) ? "Recorrido completo." : "Recorrido incompleto: no puede asociarse."}</p>}
        {errors.routeId && <p id="ride-route-error" className={shared.fieldError}>{errors.routeId}</p>}</div>
    </fieldset><fieldset className={shared.fields} disabled={pending || uncertain}><legend>Programación e inscripción</legend>
      {times.map(([key, label]) => { const candidates = madridInstants(values[key]); return <div className={shared.field} key={key}>
        <label htmlFor={`ride-${key}`}>{label}{!management && " (Europe/Madrid)"}</label><input id={`ride-${key}`} type="datetime-local" step="any" required value={values[key]} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `ride-${key}-error` : undefined} onChange={e => change(key, e.target.value)} />
        {candidates.length > 1 && <><label htmlFor={`ride-${key}-offset`}>Ocurrencia de {label.toLowerCase()}</label><select id={`ride-${key}-offset`} value={candidates.find(value => value === occurrences[key] || (baseline?.[key] && values[key] === parkingInputTime(baseline[key]) && Date.parse(value) === Date.parse(occurrences[key]))) ?? ""} onChange={e => { setOccurrences(previous => ({ ...previous, [key]: e.target.value })); onDirty(true); }}><option value="">Selecciona una ocurrencia</option>{candidates.map((value, index) => <option key={value} value={value}>{index ? "Segunda" : "Primera"} · {offsetLabel(value)}</option>)}</select></>}
        {errors[key] && <p id={`ride-${key}-error`} className={shared.fieldError}>{errors[key]}</p>}</div>; })}
      {[["capacity", "Capacidad"], ["creditCost", "Coste en créditos"]].map(([key, label]) => <div className={shared.field} key={key}><label htmlFor={`ride-${key}`}>{label}</label><input id={`ride-${key}`} inputMode="numeric" value={values[key]} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `ride-${key}-error` : undefined} onChange={e => change(key, e.target.value)} />{errors[key] && <p id={`ride-${key}-error`} className={shared.fieldError}>{errors[key]}</p>}</div>)}
      {management && !baseline && <UnavailableActivityField id="ride-destination" label="Establecimiento de destino" select />}
      {admin && baseline && <div className={shared.field}><label htmlFor="ride-destination">Establecimiento de destino</label>{destinations.isPending ? <p role="status">Cargando destinos…</p> : destinations.isError ? <button type="button" onClick={() => destinations.refetch()}>Reintentar destinos</button> : <select id="ride-destination" aria-invalid={Boolean(errors.establishmentId)} aria-describedby={errors.establishmentId ? "ride-destination-error" : undefined} value={values.establishmentId} onChange={e => change("establishmentId", e.target.value)}>{destinations.data.items.map(item => <option value={item.id} key={item.id}>{item.tradeName}{item.active ? "" : " · Inactivo"}</option>)}</select>}{errors.establishmentId && <p id="ride-destination-error" className={shared.fieldError}>{errors.establishmentId}</p>}</div>}
    </fieldset>{inline && baseline && <>{!management && <div className={layout.readOnly}>Estado<strong>{({ unpublished: "No publicada", published: "Publicada", withdrawn: "Retirada" })[baseline.publicationStatus]} · {baseline.cancelled ? "Cancelada" : "No cancelada"}</strong></div>}<div className={`${layout.readOnly} ${layout.availability}`}>Plazas disponibles<strong>{baseline.availablePlaces}</strong></div></>}{inline && !baseline && <UnavailableActivityField id="ride-availablePlaces" label="Plazas disponibles" availability />}</div>
    {routeDetails}
    {management && !baseline && selected && !routeDetail.isFetching && !routeDetail.isError && routeDetail.data && <RideRouteItinerary route={routeDetail.data} />}
    {management && <ActivityStatusFields activity={baseline ?? { type: "ride" }} creating={!baseline} published={published} cancelled={cancelled} onPublished={setPublished} onCancelled={setCancelled} disabled={pending || uncertain} />}
    {!inline && <div className={shared.actions}><button className={workbench.button} disabled={pending || uncertain}>{pending ? "Guardando…" : "Guardar salida"}</button><button type="button" className={workbench.secondary} disabled={pending || uncertain} onClick={onClose}>Cancelar</button></div>}</form></section>;
}
