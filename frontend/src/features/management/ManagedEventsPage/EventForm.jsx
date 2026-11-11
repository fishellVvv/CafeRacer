import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { adminEstablishmentsOptions } from "../../establishments/administration.js";
import { formatParkingTime, madridInstants, offsetLabel, parkingInputTime } from "../../parking/dates.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { saveEvent } from "../managedEvents.js";
import shared from "../../workspace.module.css";

const times = [["startsAt", "Inicio"], ["expectedEndAt", "Fin previsto"], ["registrationStartsAt", "Apertura de inscripción"], ["registrationEndsAt", "Cierre de inscripción"]];
const booking = ["capacity", "creditCost", "registrationStartsAt", "registrationEndsAt"];
const labels = { title: "Título", description: "Descripción", accessMode: "Modalidad", startsAt: "Inicio",
  expectedEndAt: "Fin previsto", capacity: "Capacidad", creditCost: "Coste en créditos",
  registrationStartsAt: "Apertura de inscripción", registrationEndsAt: "Cierre de inscripción" };
const modeLabels = { informational: "Informativo", registered_users: "Reservable para usuarios", active_members: "Exclusivo para socios" };
const persistedValue = (key, value) => value == null ? "Sin indicar" : key === "accessMode" ? modeLabels[value]
  : times.some(([field]) => field === key) ? formatParkingTime(value) : String(value);
const initial = (event, id) => ({ title: event?.title ?? "", description: event?.description ?? "", accessMode: event?.accessMode ?? "informational",
  startsAt: event ? parkingInputTime(event.startsAt) : "", expectedEndAt: event ? parkingInputTime(event.expectedEndAt) : "",
  registrationStartsAt: event?.registrationStartsAt ? parkingInputTime(event.registrationStartsAt) : "",
  registrationEndsAt: event?.registrationEndsAt ? parkingInputTime(event.registrationEndsAt) : "",
  capacity: event?.capacity == null ? "" : String(event.capacity), creditCost: event?.creditCost == null ? "" : String(event.creditCost), establishmentId: id });
export default function EventForm({ actor, establishmentId, event = null, onAccessError, onDirty, onBusy, onSaved, onClose, onRefresh }) {
  const client = useQueryClient(), admin = actor.administrativeRole === "general_administrator", [baseline, setBaseline] = useState(event),
    [values, setValues] = useState(() => initial(event, establishmentId)), [occurrences, setOccurrences] = useState(() => Object.fromEntries(times.map(([key]) => [key, event?.[key] ?? ""]))),
    [errors, setErrors] = useState({}), [message, setMessage] = useState(""), [pending, setPending] = useState(false),
    [uncertain, setUncertain] = useState(false), [recovered, setRecovered] = useState(null), [checked, setChecked] = useState(false);
  const request = useRef(null), busy = useRef(false);
  const destinations = useQuery({ ...adminEstablishmentsOptions(actor.id), enabled: admin && Boolean(event) });
  const denied = useParkingAccess(destinations.error, onAccessError);
  useEffect(() => () => request.current?.abort(), []);
  function change(key, value) {
    const next = { ...values, [key]: value }; setValues(next); setErrors(previous => ({ ...previous, [key]: undefined }));
    if (times.some(([name]) => name === key)) setOccurrences(previous => ({ ...previous, [key]: "" }));
    onDirty(JSON.stringify(next) !== JSON.stringify(initial(baseline, establishmentId))); setMessage("");
  }
  function choose(key, value) { setOccurrences(previous => ({ ...previous, [key]: value })); onDirty(true); }
  async function submit(e) {
    e.preventDefault(); if (busy.current || uncertain) return;
    const issues = {}, data = { title: values.title, description: values.description, accessMode: values.accessMode };
    for (const key of ["title", "description"]) if (!values[key].trim() || values[key].includes("\0")) issues[key] = "Este campo es obligatorio.";
    for (const [key] of times.filter(([name]) => values.accessMode !== "informational" || !name.startsWith("registration"))) {
      const candidates = madridInstants(values[key]);
      const chosen = candidates.length === 1 ? candidates[0] : candidates.find(value => value === occurrences[key] ||
        (baseline?.[key] && values[key] === parkingInputTime(baseline[key]) && Date.parse(value) === Date.parse(occurrences[key])));
      if (!chosen) issues[key] = candidates.length > 1 ? "Esta hora se repite. Selecciona una ocurrencia." : "Introduce una fecha válida que exista en Europe/Madrid.";
      else data[key] = baseline?.[key] && values[key] === parkingInputTime(baseline[key]) && Date.parse(chosen) === Date.parse(baseline[key]) ? baseline[key] : chosen;
    }
    if (values.accessMode === "informational") for (const key of booking) data[key] = null;
    else for (const key of ["capacity", "creditCost"]) {
      const number = Number(values[key]);
      if (!/^\d+$/u.test(values[key]) || !Number.isInteger(number) || number < (key === "capacity" ? 1 : 0) || number > 2147483647) issues[key] = "Introduce un entero válido.";
      else data[key] = number;
    }
    if (data.startsAt && data.expectedEndAt && Date.parse(data.expectedEndAt) <= Date.parse(data.startsAt)) issues.expectedEndAt = "El fin debe ser posterior al inicio.";
    if (data.registrationStartsAt && data.registrationEndsAt && (Date.parse(data.registrationStartsAt) >= Date.parse(data.registrationEndsAt) || Date.parse(data.registrationEndsAt) > Date.parse(data.startsAt))) issues.registrationEndsAt = "El cierre debe ser posterior a la apertura y no posterior al inicio.";
    if (admin && baseline && values.establishmentId !== establishmentId) {
      if (!destinations.data?.items.some(item => item.id === values.establishmentId)) issues.establishmentId = "Selecciona un establecimiento válido.";
      else data.establishmentId = values.establishmentId;
    }
    if (Object.keys(issues).length) { setErrors(issues); setMessage("Revisa los campos indicados."); return; }
    const changes = baseline ? Object.fromEntries(Object.entries(data).filter(([key, value]) => value !== baseline[key])) : data;
    if (baseline && data.accessMode === "informational" && baseline.accessMode !== "informational") for (const key of booking) changes[key] = null;
    if (!Object.keys(changes).length) { setMessage("No hay cambios que guardar."); return; }
    busy.current = true; onBusy(true); setPending(true); setErrors({}); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const token = await getCsrf({ signal: controller.signal }); const result = await saveEvent(establishmentId, baseline?.id, changes, token, controller.signal);
      if (current()) await onSaved(result);
    } catch (error) {
      if (!current()) return; if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain));
      setMessage(error.uncertain ? "No se conoce el resultado. Consulta el estado antes de decidir si vuelves a enviar." : error.status === 409 ? "Las reservas confirmadas impiden modificar estas condiciones. Conserva el borrador y revisa el detalle." : error.status === 404 ? "El evento no está disponible en este establecimiento." : error.status === 422 ? "El servidor ha rechazado los datos. Revisa el formulario." : "No se ha podido guardar el evento.");
    } finally { busy.current = false; if (!controller.signal.aborted) { setPending(false); onBusy(false); } }
  }
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  return <section className={shared.panel} aria-busy={pending}><h3>{baseline ? "Editar evento" : "Crear evento"}</h3>
    {message && <p role="alert" className={shared.error}>{message}</p>}
    {uncertain && <button type="button" className={shared.secondary} onClick={async () => { const result = await onRefresh(baseline && admin ? values.establishmentId : undefined); if (result.isSuccess) { setRecovered(result.data); setChecked(true); } else setMessage("No se ha podido consultar el estado. Inténtalo de nuevo."); }}>Consultar estado actual</button>}
    {checked && <section className={shared.confirmation}><h4>Estado persistido</h4>{baseline ? <dl>{["title", "description", "accessMode", "startsAt", "expectedEndAt", ...booking].map(key => <div key={key}><dt>{labels[key]}</dt><dd>{persistedValue(key, recovered?.[key])}</dd></div>)}</dl> : <p>Consulta el listado actualizado antes de decidir si intentas crear otro evento.</p>}
      {baseline && recovered?.establishmentId !== establishmentId ? <button type="button" className={shared.secondary} onClick={() => onSaved(recovered)}>Ir al establecimiento de destino</button> :
        <button type="button" className={shared.secondary} onClick={() => { if (baseline && recovered) { setBaseline(recovered); onDirty(JSON.stringify(values) !== JSON.stringify(initial(recovered, establishmentId))); } setUncertain(false); setChecked(false); setMessage(""); }}>Conservar borrador</button>}
      <button type="button" className={shared.secondary} onClick={onClose}>Descartar borrador</button></section>}
    <form noValidate onSubmit={submit}><fieldset className={shared.fields} disabled={pending || uncertain}><legend>Descripción</legend>
      {[ ["title", "Título"], ["description", "Descripción"] ].map(([key, label]) => <div className={shared.field} key={key}><label htmlFor={`event-${key}`}>{label}</label>
        <input id={`event-${key}`} value={values[key]} required aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `event-${key}-error` : undefined} onChange={e => change(key, e.target.value)} />
        {errors[key] && <p className={shared.fieldError} id={`event-${key}-error`}>{errors[key]}</p>}</div>)}
      <div className={shared.field}><label htmlFor="event-mode">Modalidad</label><select id="event-mode" aria-invalid={Boolean(errors.accessMode)} aria-describedby={errors.accessMode ? "event-mode-error" : undefined} value={values.accessMode} onChange={e => change("accessMode", e.target.value)}><option value="informational">Informativo</option><option value="registered_users">Reservable para usuarios</option><option value="active_members">Exclusivo para socios</option></select>{errors.accessMode && <p className={shared.fieldError} id="event-mode-error">{errors.accessMode}</p>}</div>
    </fieldset><fieldset className={shared.fields} disabled={pending || uncertain}><legend>Programación e inscripción</legend>
      {times.filter(([key]) => values.accessMode !== "informational" || !key.startsWith("registration")).map(([key, label]) => { const candidates = madridInstants(values[key]); return <div className={shared.field} key={key}>
        <label htmlFor={`event-${key}`}>{label} (Europe/Madrid)</label><input id={`event-${key}`} type="datetime-local" step="any" required value={values[key]} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `event-${key}-error` : undefined} onChange={e => change(key, e.target.value)} />
        {candidates.length > 1 && <><label htmlFor={`event-${key}-offset`}>Ocurrencia de {label.toLowerCase()}</label><select id={`event-${key}-offset`} value={candidates.find(value => value === occurrences[key] || (baseline?.[key] && values[key] === parkingInputTime(baseline[key]) && Date.parse(value) === Date.parse(occurrences[key]))) ?? ""} onChange={e => choose(key, e.target.value)}><option value="">Selecciona una ocurrencia</option>{candidates.map((value, index) => <option key={value} value={value}>{index ? "Segunda" : "Primera"} · {offsetLabel(value)}</option>)}</select></>}
        {errors[key] && <p id={`event-${key}-error`} className={shared.fieldError}>{errors[key]}</p>}</div>; })}
      {values.accessMode !== "informational" && [["capacity", "Capacidad"], ["creditCost", "Coste en créditos"]].map(([key, label]) => <div className={shared.field} key={key}><label htmlFor={`event-${key}`}>{label}</label><input id={`event-${key}`} inputMode="numeric" value={values[key]} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `event-${key}-error` : undefined} onChange={e => change(key, e.target.value)} />{errors[key] && <p id={`event-${key}-error`} className={shared.fieldError}>{errors[key]}</p>}</div>)}
      {admin && baseline && <div className={shared.field}><label htmlFor="event-destination">Establecimiento de destino</label>{destinations.isPending ? <p role="status">Cargando destinos…</p> : destinations.isError ? <button type="button" onClick={() => destinations.refetch()}>Reintentar destinos</button> : <select id="event-destination" aria-invalid={Boolean(errors.establishmentId)} aria-describedby={errors.establishmentId ? "event-destination-error" : undefined} value={values.establishmentId} onChange={e => change("establishmentId", e.target.value)}>{destinations.data.items.map(item => <option value={item.id} key={item.id}>{item.tradeName}{item.active ? "" : " · Inactivo"}</option>)}</select>}{errors.establishmentId && <p id="event-destination-error" className={shared.fieldError}>{errors.establishmentId}</p>}</div>}
    </fieldset>{baseline && baseline.capacity != null && baseline.availablePlaces < baseline.capacity && <p>Las reservas confirmadas protegen algunas condiciones del evento.</p>}
    <div className={shared.actions}><button className={shared.button} disabled={pending || uncertain}>{pending ? "Guardando…" : "Guardar evento"}</button><button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={onClose}>Cancelar</button></div></form></section>;
}
