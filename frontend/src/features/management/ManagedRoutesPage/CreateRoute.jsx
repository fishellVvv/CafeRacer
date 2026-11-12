import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { createManagedRoute, routesKey } from "../managedRoutes.js";
import { initial, labels, parseForm } from "../routeForm.js";
import shared from "../../workspace.module.css";

export default function CreateRoute({ actor, establishmentId, onAccessError, onCreated, onChecked, blocked, onBusy }) {
  const client = useQueryClient(), [values, setValues] = useState(initial), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState("");
  const busy = useRef(false), request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onBusy?.(pending || uncertain); return () => onBusy?.(false); }, [onBusy, pending, uncertain]);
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

