import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { saveRoutePoints, routesKey } from "../managedRoutes.js";
import { validatePointDraft } from "./pointsValidation.js";
import shared from "../../workspace.module.css";
import styles from "./ManagedRoutesPage.module.css";
import activityStyles from "../ActivityDetails.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const valuesOf = point => ({ ...point, name: point.name ?? "", establishmentId: point.establishmentId ?? "",
  sortOrder: String(point.sortOrder), latitude: String(point.latitude), longitude: String(point.longitude) });
const numeric = value => value.trim() === "" ? NaN : Number(value);
const normalized = point => ({ ...(point.id === undefined ? {} : { id: point.id }), sortOrder: numeric(point.sortOrder), role: point.role,
  name: point.name === "" ? null : point.name, latitude: numeric(point.latitude), longitude: numeric(point.longitude),
  establishmentId: point.establishmentId === "" ? null : point.establishmentId });

export default function PointsEditor({ points, published, routeId, actor, establishmentId, onAccessError, onRefresh, onDirty, onClose, onBusy, compact = false }) {
  const client = useQueryClient(), busy = useRef(false), request = useRef(null);
  const notify = useNotification();
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState(""), [fieldErrors, setFieldErrors] = useState({}), [persisted, setPersisted] = useState(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onBusy?.(pending || uncertain); return () => onBusy?.(false); }, [onBusy, pending, uncertain]);
  const counter = useRef(0);
  const [initial, setInitial] = useState(() => points.map(point => ({ key: `existing-${point.id}`, ...valuesOf(point) })));
  const [draft, setDraft] = useState(initial), [checked, setChecked] = useState(false);
  const errors = validatePointDraft(draft.map(normalized), published);
  function update(next) { setDraft(next); onDirty(JSON.stringify(next) !== JSON.stringify(initial)); }
  function change(key, field, value) { update(draft.map(point => point.key === key ? { ...point, [field]: value } : point)); }
  function add() {
    const used = new Set(draft.map(point => numeric(point.sortOrder)));
    let position = draft.length ? Math.max(...used) + 1 : 1;
    if (!Number.isInteger(position) || position > 2147483647) { position = -2147483648; while (used.has(position)) position++; }
    const next = { key: `new-${++counter.current}`, sortOrder: String(position), role: "intermediate", name: "", latitude: "", longitude: "", establishmentId: "" };
    update(position < numeric(draft[0]?.sortOrder ?? "0") ? [next, ...draft] : [...draft, next]);
  }
  function move(index, direction) {
    const next = [...draft], other = index + direction;
    if (other < 0 || other >= next.length) return;
    const first = next[index], second = next[other];
    next[index] = { ...second, sortOrder: first.sortOrder }; next[other] = { ...first, sortOrder: second.sortOrder };
    update(next);
  }
  function adopt(items) {
    const next = items.map(point => ({ key: `existing-${point.id}`, ...valuesOf(point) }));
    setInitial(next); setDraft(next); setUncertain(false); setPersisted(null); setFieldErrors({}); onDirty(false);
    client.setQueryData([...routesKey(actor.id, establishmentId), routeId], old => old ? { ...old, points: items } : old);
    void client.invalidateQueries({ queryKey: routesKey(actor.id, establishmentId), exact: true });
  }
  async function save() {
    if (busy.current || uncertain) return;
    setChecked(true); if (errors.length) return;
    const body = draft.map(normalized), before = initial.map(normalized);
    if (JSON.stringify(body) === JSON.stringify(before)) { setMessage("No hay cambios que guardar."); return; }
    busy.current = true; setPending(true); setMessage(""); setFieldErrors({});
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const saved = await saveRoutePoints(routeId, body, { signal: controller.signal, csrfToken });
      if (current()) { adopt(saved); notify?.({ type: "success", message: "Recorrido guardado." }); }
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setFieldErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain));
      setMessage(error.uncertain ? "No se ha podido confirmar el guardado. Consulta el recorrido persistido antes de continuar." : error.status === 409 ? "El recorrido está protegido por reservas confirmadas de una salida no finalizada." : error.status === 404 ? "La ruta no está disponible." : error.status === 422 ? "El recorrido no es válido. Revisa los datos." : "No se ha podido guardar el recorrido.");
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  async function recover() {
    const result = await onRefresh();
    if (!result.isSuccess) { setMessage("No se ha podido consultar el recorrido. Inténtalo de nuevo."); return; }
    const actual = result.data.points, wanted = draft.map(normalized).sort((a,b) => a.sortOrder-b.sortOrder);
    const signature = point => JSON.stringify([point.role,point.name,point.latitude,point.longitude,point.establishmentId]);
    const fresh = wanted.filter(point => point.id === undefined), signatures = fresh.map(signature);
    const oldIds = new Set(initial.map(point => point.id));
    const match = new Set(signatures).size === signatures.length && actual.length === wanted.length && wanted.every((point, index) =>
      actual[index].sortOrder === point.sortOrder && signature(actual[index]) === signature(point) &&
      (point.id ? point.id === actual[index].id : !oldIds.has(actual[index].id)));
    if (match) { adopt(actual); setMessage("El recorrido persistido coincide con el borrador; se han recuperado sus identificadores."); }
    else { setPersisted(actual); setMessage("El resultado no puede conciliarse automáticamente. Compara ambos recorridos antes de decidir."); }
  }
  function discard() {
    if (JSON.stringify(draft) !== JSON.stringify(initial) && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    onDirty(false); onClose();
  }
  return <section aria-labelledby="points-editor-title">
    <h3 id="points-editor-title">Editar recorrido</h3>
    <p>Los cambios se guardan como recorrido completo.</p>
    {message && <p role={uncertain || fieldErrors && Object.keys(fieldErrors).length ? "alert" : "status"}>{message}</p>}
    {uncertain && <button type="button" className={shared.secondary} onClick={recover}>Consultar recorrido persistido</button>}
    {persisted && <section className={shared.confirmation}><h4>Recorrido persistido</h4><ol>{persisted.map(point => <li key={point.id}>{point.sortOrder} · {point.role} · {point.name ?? "Sin nombre"} · {point.latitude}, {point.longitude} · Establecimiento {point.establishmentId ?? "sin indicar"} · ID {point.id}</li>)}</ol><p>El borrador local sigue visible abajo. Si no coinciden, no se puede volver a guardar hasta adoptar el estado persistido.</p><button type="button" className={shared.secondary} onClick={() => setMessage("Borrador conservado para revisión; el guardado sigue bloqueado hasta reconciliarlo.")}>Conservar borrador para revisión</button><button type="button" className={shared.secondary} onClick={() => { adopt(persisted); setMessage("Se ha adoptado el recorrido persistido."); }}>Descartar borrador y adoptar recorrido</button></section>}
    <ol className={compact ? styles.pointList : undefined}>{draft.map((point, index) => <li className={compact ? styles.pointRow : undefined} key={point.key}>
      <fieldset className={compact ? `${styles.pointFields} ${activityStyles.inlineForm}` : shared.fields} disabled={pending || uncertain}><legend>Punto {index + 1}{point.id ? ` · ID ${point.id}` : " · Nuevo"}</legend>
        {[ ["sortOrder", "Posición"], ["name", "Nombre"], ["latitude", "Latitud"], ["longitude", "Longitud"], ["establishmentId", "ID del establecimiento"] ].map(([field, label]) =>
          <div className={shared.field} key={field}><label htmlFor={`${point.key}-${field}`}>{label}</label>
            <input id={`${point.key}-${field}`} value={point[field]} aria-invalid={Boolean(fieldErrors[`points/${index}/${field}`])} aria-describedby={fieldErrors[`points/${index}/${field}`] ? `${point.key}-${field}-error` : checked && errors.length ? "points-errors" : undefined}
              onChange={event => change(point.key, field, event.target.value)} />{fieldErrors[`points/${index}/${field}`] && <p id={`${point.key}-${field}-error`} className={shared.fieldError}>{fieldErrors[`points/${index}/${field}`]}</p>}</div>)}
        <div className={shared.field}><label htmlFor={`${point.key}-role`}>Función</label><select id={`${point.key}-role`} aria-invalid={Boolean(fieldErrors[`points/${index}/role`])} aria-describedby={fieldErrors[`points/${index}/role`] ? `${point.key}-role-error` : checked && errors.length ? "points-errors" : undefined} value={point.role} onChange={event => change(point.key, "role", event.target.value)}>
          <option value="departure">Salida</option><option value="intermediate">Intermedio</option><option value="arrival">Llegada</option>
        </select>{fieldErrors[`points/${index}/role`] && <p id={`${point.key}-role-error`} className={shared.fieldError}>{fieldErrors[`points/${index}/role`]}</p>}</div>
        <div className={shared.actions}><button type="button" className={shared.secondary} disabled={index === 0} onClick={() => move(index, -1)}>Subir punto {index + 1}</button>
          <button type="button" className={shared.secondary} disabled={index === draft.length - 1} onClick={() => move(index, 1)}>Bajar punto {index + 1}</button>
          <button type="button" className={shared.secondary} onClick={() => update(draft.filter(item => item.key !== point.key))}>Eliminar punto {index + 1}</button></div>
      </fieldset>
    </li>)}</ol>
    {checked && errors.length > 0 && <div id="points-errors" role="alert" className={shared.error}><p>Revisa el recorrido:</p><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}
    {checked && errors.length === 0 && <p role="status">Los datos comprobables del recorrido son válidos. El servidor verificará las asociaciones al guardar.</p>}
    <div className={shared.actions}><button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={add}>Añadir punto</button>
      <button type="button" className={shared.secondary} onClick={() => setChecked(true)}>Comprobar recorrido</button>
      <button type="button" className={shared.button} disabled={pending || uncertain} onClick={save}>{pending ? "Guardando recorrido…" : "Guardar recorrido"}</button>
      <button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={discard}>Descartar recorrido</button></div>
  </section>;
}
