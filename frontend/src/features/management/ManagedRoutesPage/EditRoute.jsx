import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { editManagedRoute, routesKey } from "../managedRoutes.js";
import { initial, labels, parseForm } from "../routeForm.js";
import shared from "../../workspace.module.css";

export default function EditRoute({ actor, establishmentId, route, onAccessError, onDirty, onClose, onRefresh }) {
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
