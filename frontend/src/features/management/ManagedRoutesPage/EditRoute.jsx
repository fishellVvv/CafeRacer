import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { editManagedRoute, routesKey } from "../managedRoutes.js";
import { initial, labels, parseForm } from "../routeForm.js";
import shared from "../../workspace.module.css";
import styles from "../ActivityDetails.module.css";
import RouteFormFields from "./RouteFormFields.jsx";
import routeStyles from "./ManagedRoutesPage.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

export default function EditRoute({ actor, establishmentId, route, onAccessError, onDirty, onClose, onRefresh, onBusy, readOnly = false, disabled = false, management = false, footerActions, footerEndActions }) {
  const notify = useNotification();
  const [baseline, setBaseline] = useState(route), [recovered, setRecovered] = useState(null);
  const client = useQueryClient(), [values, setValues] = useState(() => Object.fromEntries(Object.keys(initial).map(key => [key, baseline[key] == null ? "" : String(baseline[key])])));
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState(""), [fieldErrors, setFieldErrors] = useState({});
  const busy = useRef(false), request = useRef(null); useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onBusy?.(pending || uncertain); return () => onBusy?.(false); }, [onBusy, pending, uncertain]);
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
      await client.invalidateQueries({ queryKey: routesKey(actor.id, establishmentId), exact: true });
      if (current()) { if (management) { setBaseline(updated); setValues(Object.fromEntries(Object.keys(initial).map(key => [key, updated[key] == null ? "" : String(updated[key])] ))); onDirty(false); } onClose(true); }
    } catch (error) {
      if (!current()) return; if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      if (!error.uncertain && ![404, 409, 422].includes(error.status)) { notify?.({ type: "error", message: "No se ha podido guardar la ruta." }); return; }
      setFieldErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain)); setMessage(error.uncertain ? "No se ha podido confirmar el cambio. Consulta el detalle antes de continuar." : error.status === 409 ? "Las características están protegidas por reservas confirmadas de una salida no finalizada." : error.status === 404 ? "La ruta ya no está disponible." : error.status === 422 ? "Los datos no son válidos. Revisa el formulario." : "No se ha podido guardar la ruta.");
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  const parsed = parseForm(values);
  const hasChanges = parsed && Object.entries(parsed).some(([key, value]) => value !== baseline[key]);
  const saveButton = !readOnly && <button type="submit" form="managed-route-general-form" className={shared.button} disabled={pending || uncertain || disabled || !hasChanges}>{pending ? "Guardando…" : "Guardar"}</button>;
  return <section>{!management && <h3>Editar datos generales</h3>}{message && <p role="alert" className={shared.error}>{message}</p>}
    {uncertain && <button type="button" className={shared.secondary} onClick={async () => { const result = await onRefresh(); if (result.isSuccess) setRecovered(result.data); else setMessage("No se ha podido consultar el detalle. Inténtalo de nuevo."); }}>Consultar detalle</button>}
    {recovered && <section className={shared.confirmation}><h4>Valores persistidos</h4><dl>{Object.keys(initial).map(key => <div key={key}><dt>{labels[key] ?? (key === "difficulty" ? "Dificultad" : "Tipo de recorrido")}</dt><dd>{recovered[key] == null ? "Sin indicar" : String(recovered[key])}</dd></div>)}</dl><button type="button" className={shared.secondary} onClick={() => { setBaseline(recovered); setRecovered(null); setUncertain(false); setMessage(""); }}>Conservar borrador</button><button type="button" className={shared.secondary} onClick={() => { if (!management) { onClose(); return; } setBaseline(recovered); setValues(Object.fromEntries(Object.keys(initial).map(key => [key, recovered[key] == null ? "" : String(recovered[key])]))); setRecovered(null); setUncertain(false); setMessage(""); onDirty(false); }}>Descartar borrador</button></section>}
    <form id={management ? "managed-route-general-form" : undefined} className={management ? styles.inlineForm : undefined} onSubmit={save}><RouteFormFields management={management} values={values} prefix="edit-route" disabled={pending || uncertain || readOnly || disabled} fieldErrors={fieldErrors} onChange={change} />
      {!management && !readOnly && <div className={shared.actions}><button className={shared.button} disabled={pending || uncertain || disabled}>{pending ? "Guardando…" : "Guardar cambios"}</button>
        <button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={() => { if (!Object.keys(values).some(key => values[key] !== (baseline[key] == null ? "" : String(baseline[key]))) || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) onClose(); }}>Cancelar</button></div>}
    </form>
    {management && <div className={`${styles.footer} ${routeStyles.formFooter} ${footerEndActions ? routeStyles.groupedFormFooter : ""}`}>
      <div className={routeStyles.footerLinks}>{footerActions}</div>
      {footerEndActions ? <div className={routeStyles.footerEnd}>{footerEndActions}{saveButton}</div> : saveButton}
    </div>}
  </section>;
}
