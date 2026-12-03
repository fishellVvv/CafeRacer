import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { saveRoutePoints, routesKey } from "../managedRoutes.js";
import { validatePointDraft } from "./pointsValidation.js";
import shared from "../../workspace.module.css";
import styles from "./ManagedRoutesPage.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";
import { getEstablishments } from "../../establishments/establishments.js";
import hours from "../OpeningHoursEditor/OpeningHoursEditor.module.css";

const valuesOf = point => ({ ...point, name: point.name ?? "", establishmentId: point.establishmentId ?? "",
  sortOrder: String(point.sortOrder), latitude: String(point.latitude), longitude: String(point.longitude) });
const numeric = value => value.trim() === "" ? NaN : Number(value);
const normalized = point => ({ ...(point.id === undefined ? {} : { id: point.id }), sortOrder: numeric(point.sortOrder), role: point.role,
  name: point.name === "" ? null : point.name, latitude: numeric(point.latitude), longitude: numeric(point.longitude),
  establishmentId: point.establishmentId === "" ? null : point.establishmentId });
const arrange = points => points.map((point, index) => ({ ...point, sortOrder: String(index + 1), role: index === 0 ? "departure" : index === points.length - 1 ? "arrival" : "intermediate" }));

export default function PointsEditor({ points, published, routeId, actor, establishmentId, knownEstablishments, onAccessError, onRefresh, onDirty, onClose, onBusy, compact = false, embedded = false }) {
  const client = useQueryClient(), busy = useRef(false), request = useRef(null);
  const central = compact && establishmentId === null;
  const establishments = useQuery({ queryKey: ["establishments", "list"], queryFn: getEstablishments, enabled: compact && (central || Boolean(establishmentId)), retry: false });
  const options = establishments.data?.items ?? [];
  const origin = establishments.data?.items.find(item => item.id === establishmentId);
  const notify = useNotification();
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState(""), [fieldErrors, setFieldErrors] = useState({}), [persisted, setPersisted] = useState(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onBusy?.(pending || uncertain); return () => onBusy?.(false); }, [onBusy, pending, uncertain]);
  const counter = useRef(0);
  const [initial, setInitial] = useState(() => { const items = points.map(point => ({ key: `existing-${point.id}`, ...valuesOf(point) })); return compact ? arrange(items) : items; });
  const [draft, setDraft] = useState(initial), [checked, setChecked] = useState(false);
  const errors = validatePointDraft(draft.map(normalized), published);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  function update(next) { setDraft(next); onDirty(JSON.stringify(next) !== JSON.stringify(initial)); }
  function change(key, field, value) { update(draft.map(point => point.key === key ? { ...point, [field]: value } : point)); }
  function add() {
    if (compact) { update(arrange([...draft, { key: `new-${++counter.current}`, name: "", latitude: "", longitude: "", establishmentId: "" }])); return; }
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
    update(compact ? arrange(next) : next);
  }
  function associate(key, enabled) {
    update(draft.map(point => point.key !== key ? point : enabled && origin ? { ...point, establishmentId, name: origin.tradeName, latitude: String(origin.latitude), longitude: String(origin.longitude) } : { ...point, establishmentId: "" }));
  }
  function selectEstablishment(key, id) {
    if (!id) { change(key, "establishmentId", ""); return; }
    const option = options.find(item => item.id === id);
    if (!option) return;
    update(draft.map(point => point.key === key ? { ...point, establishmentId: option.id, name: option.tradeName,
      latitude: String(option.latitude), longitude: String(option.longitude) } : point));
  }
  function adopt(items) {
    const mapped = items.map(point => ({ key: `existing-${point.id}`, ...valuesOf(point) }));
    const next = compact ? arrange(mapped) : mapped;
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
  return <section aria-label={compact || embedded ? "Puntos del recorrido" : undefined} aria-labelledby={compact || embedded ? undefined : "points-editor-title"}>
    {!compact && !embedded && <><h3 id="points-editor-title">Editar recorrido</h3><p>Los cambios se guardan como recorrido completo.</p></>}
    {message && <p role={uncertain || fieldErrors && Object.keys(fieldErrors).length ? "alert" : "status"}>{message}</p>}
    {uncertain && <button type="button" className={shared.secondary} onClick={recover}>Consultar recorrido persistido</button>}
    {persisted && <section className={shared.confirmation}><h4>Recorrido persistido</h4><ol>{persisted.map(point => <li key={point.id}>{point.sortOrder} · {point.role} · {point.name ?? "Sin nombre"} · {point.latitude}, {point.longitude} · Establecimiento {point.establishmentId ?? "sin indicar"} · ID {point.id}</li>)}</ol><p>El borrador local sigue visible abajo. Si no coinciden, no se puede volver a guardar hasta adoptar el estado persistido.</p><button type="button" className={shared.secondary} onClick={() => setMessage("Borrador conservado para revisión; el guardado sigue bloqueado hasta reconciliarlo.")}>Conservar borrador para revisión</button><button type="button" className={shared.secondary} onClick={() => { adopt(persisted); setMessage("Se ha adoptado el recorrido persistido."); }}>Descartar borrador y adoptar recorrido</button></section>}
    {central && establishments.isPending && <p role="status">Cargando establecimientos…</p>}
    {central && establishments.isError && <p role="status">No se han podido consultar los establecimientos. <button type="button" className={shared.secondary} onClick={() => establishments.refetch()}>Reintentar</button></p>}
    {compact ? <div className={styles.pointsEditor} role="region" aria-label="Tabla de puntos del recorrido" tabIndex={0}><table className={`${styles.pointsTable} ${central ? styles.centralPoints : ""}`}>
      <thead><tr>{["Posición", "Función", "Nombre", "Latitud", "Longitud", "Establecimiento", "Acciones"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{draft.map((point, index) => <tr key={point.key}>
        <td className={styles.pointNumber}>{String(index + 1).padStart(2, "0")}</td>
        <td className={styles.pointNumber}>{point.role === "departure" ? "Salida" : point.role === "arrival" ? "Llegada" : "Intermedio"}</td>
        {[["name", "Nombre"], ["latitude", "Latitud"], ["longitude", "Longitud"]].map(([field, label]) =>
          <td key={field}><div className={shared.field}>
            {field !== "name" && <span className={styles.mobileCoordinate} aria-hidden="true">{field === "latitude" ? "Lat:" : "Lon:"}</span>}
            <input id={`${point.key}-${field}`} aria-label={`${label} del punto ${index + 1}`} disabled={pending || uncertain} value={point[field]} readOnly={Boolean(point.establishmentId) && (central || point.establishmentId === establishmentId)} onChange={event => change(point.key, field, event.target.value)} aria-invalid={Boolean(fieldErrors[`points/${index}/${field}`])} aria-describedby={fieldErrors[`points/${index}/${field}`] ? `${point.key}-${field}-error` : checked && errors.length ? "points-errors" : undefined} />
            {fieldErrors[`points/${index}/${field}`] && <p id={`${point.key}-${field}-error`} className={shared.fieldError}>{fieldErrors[`points/${index}/${field}`]}</p>}</div></td>)}
        <td className={styles.pointAssociation}>{central ? <div className={shared.field}>
          <select aria-label={`Establecimiento del punto ${index + 1}`} value={point.establishmentId}
            disabled={pending || uncertain} onChange={event => selectEstablishment(point.key, event.target.value)}
            aria-invalid={Boolean(fieldErrors[`points/${index}/establishmentId`])}
            aria-describedby={fieldErrors[`points/${index}/establishmentId`] ? `${point.key}-establishment-error` : undefined}>
            <option value="">Sin establecimiento</option>
            {point.establishmentId && !options.some(item => item.id === point.establishmentId) &&
              <option value={point.establishmentId} disabled>{knownEstablishments?.find(item => item.id === point.establishmentId)?.tradeName ?? "Establecimiento asociado"} (no disponible)</option>}
            {options.map(item => <option value={item.id} key={item.id}>{item.tradeName}</option>)}
          </select>
          {fieldErrors[`points/${index}/establishmentId`] && <p id={`${point.key}-establishment-error`} className={shared.fieldError}>{fieldErrors[`points/${index}/establishmentId`]}</p>}
        </div> : <label><input type="checkbox" title={point.establishmentId && point.establishmentId !== establishmentId ? `Otro establecimiento asociado (${point.establishmentId})` : undefined} aria-label={point.establishmentId && point.establishmentId !== establishmentId ? `Otro establecimiento asociado (${point.establishmentId}), punto ${index + 1}` : `Establecimiento del punto ${index + 1}`} checked={Boolean(point.establishmentId)} disabled={pending || uncertain || (point.establishmentId !== "" && point.establishmentId !== establishmentId) || (!point.establishmentId && !origin)} onChange={event => associate(point.key, event.target.checked)} /><span className={styles.mobileAssociation} aria-hidden="true">Establecimiento</span></label>}</td>
        <td><div className={styles.pointActions}>
          <div className={styles.pointArrows}>
          <button type="button" className={styles.pointAction} title="Subir punto" aria-label={`Subir punto ${index + 1}`} disabled={pending || uncertain || index === 0} onClick={() => move(index, -1)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 15 6-6 6 6" /></svg></button>
          <button type="button" className={styles.pointAction} title="Bajar punto" aria-label={`Bajar punto ${index + 1}`} disabled={pending || uncertain || index === draft.length - 1} onClick={() => move(index, 1)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></button>
          </div><button type="button" className={`${shared.secondary} ${hours.delete} ${styles.pointDelete}`} title="Eliminar punto" aria-label={`Eliminar punto ${index + 1}`} disabled={pending || uncertain} onClick={() => update(arrange(draft.filter(item => item.key !== point.key)))}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 4h4m-8 3 1 13h10l1-13M10 11v5m4-5v5" /></svg></button>
        </div></td>
      </tr>)}<tr><td><button type="button" className={`${shared.secondary} ${styles.pointAddButton}`} aria-label="Añadir punto" title="Añadir punto" disabled={pending || uncertain} onClick={add}>+</button></td><td colSpan={6} className={styles.savePoint}><button type="button" className={shared.button} disabled={pending || uncertain || !dirty || (!central && draft.length < 2)} onClick={save}>{pending ? "Guardando recorrido…" : "Guardar"}</button></td></tr></tbody>
    </table></div> : <ol>{draft.map((point, index) => <li key={point.key}>
      <fieldset className={shared.fields} disabled={pending || uncertain}><legend>Punto {index + 1}{point.id ? ` · ID ${point.id}` : " · Nuevo"}</legend>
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
    </li>)}</ol>}
    {compact && !central && !origin && <p role="status">{establishments.isPending ? "Cargando establecimiento de origen…" : "No se pueden obtener los datos del establecimiento de origen."}</p>}
    {!compact && <div className={shared.actions}><button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={add}>Añadir punto</button>
      <button type="button" className={shared.secondary} onClick={() => setChecked(true)}>Comprobar recorrido</button>
      <button type="button" className={shared.button} disabled={pending || uncertain} onClick={save}>{pending ? "Guardando recorrido…" : "Guardar recorrido"}</button>
      <button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={discard}>Descartar recorrido</button></div>}
    {checked && errors.length > 0 && <div id="points-errors" role="alert" className={shared.error}><p>Revisa el recorrido:</p><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}
    {!compact && checked && errors.length === 0 && <p role="status">Los datos comprobables del recorrido son válidos. El servidor verificará las asociaciones al guardar.</p>}
  </section>;
}
