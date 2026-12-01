import workbench from "../workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { operationalFields, operationalKey, operationalOptions, saveAvailability, saveOperationalInfo } from "../operational.js";
import EstablishmentGallery from "./EstablishmentGallery/EstablishmentGallery.jsx";
import shared from "../../workspace.module.css";
import styles from "./OperationalPanel.module.css";
import activityStyles from "../ActivityDetails.module.css";
import OpeningHoursEditor from "../OpeningHoursEditor/OpeningHoursEditor.jsx";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const labels = { openingHours: "Horarios", contactPhone: "Teléfono", contactEmail: "Correo electrónico", operationalNotices: "Avisos operativos" };
const formValues = info => Object.fromEntries(operationalFields.map(field => [field, info[field] ?? ""]));

export default function OperationalPanel({ actor, establishmentId, onAccessError }) {
  const [revision, setRevision] = useState(0);
  const query = useQuery(operationalOptions(actor.id, establishmentId));
  const denied = useParkingAccess(query.error, onAccessError);
  return <div className={styles.stack}>
    {denied ? <p role="status">Actualizando el acceso…</p>
      : query.isPending || query.isFetching ? <p role="status">Cargando información operativa…</p>
        : query.isError ? <section className={workbench.panel}><p role="alert" className={shared.error}>
          {query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se ha podido cargar la información operativa."}</p>
          <button type="button" className={workbench.secondary} onClick={() => query.refetch()}>Reintentar</button></section>
          : <OperationalEditor key={revision} actor={actor} establishmentId={establishmentId} initial={query.data} onAccessError={onAccessError}
            onRefresh={async () => { const result = await query.refetch(); if (result.isSuccess) setRevision(value => value + 1); }} />}
  </div>;
}

function OperationalEditor({ actor, establishmentId, initial, onAccessError, onRefresh }) {
  const client = useQueryClient(), [info, setInfo] = useState(initial), [values, setValues] = useState(() => formValues(initial));
  const notify = useNotification();
  const [feedback, setFeedback] = useState(null), [uncertain, setUncertain] = useState(false), [pending, setPending] = useState(false), [galleryLocked, setGalleryLocked] = useState(false);
  const [valid, setValid] = useState(true);
  const [hoursValid, setHoursValid] = useState(true);
  const request = useRef(null), busy = useRef(false);
  useEffect(() => () => request.current?.abort(), []);

  const changes = Object.fromEntries(operationalFields.map(field => [field, values[field].trim() ? values[field] : null])
    .filter(([field, value]) => value !== info[field]));

  async function mutate(action, service = false) {
    if (busy.current || uncertain || galleryLocked) return;
    busy.current = true; setPending(true); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey);
    const current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const result = await action({ csrfToken, signal: controller.signal });
      if (!current()) return;
      const next = result.services ? result : { ...info, services: info.services.map(item => item.id === result.id ? result : item) };
      setInfo(next); if (result.services) setValues(formValues(next));
      client.setQueryData(operationalKey(actor.id, establishmentId), next);
      void client.invalidateQueries({ queryKey: ["establishments", "detail", establishmentId] });
      notify({ type: "success", message: "Cambios guardados." });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain));
      const text = error.uncertain ? "No se ha podido confirmar el cambio. Consulta el estado actual antes de volver a intentarlo."
        : error.status === 404 ? "El establecimiento o servicio ya no está disponible. Consulta el estado actual."
          : error.status === 422 ? "Los datos no son válidos. Revisa los campos e inténtalo de nuevo."
            : "No se ha podido guardar. Comprueba la conexión e inténtalo de nuevo.";
      if (!error.uncertain && (service || ![404, 422].includes(error.status))) notify({ type: "error", message: text });
      else setFeedback({ kind: "error", text });
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }

  function submit(event) {
    event.preventDefault();
    if (!Object.keys(changes).length) { setFeedback({ kind: "error", text: "No hay cambios que guardar." }); return; }
    void mutate(options => saveOperationalInfo(establishmentId, changes, options));
  }
  return <div className={styles.stack}>
    {feedback && <p role={feedback.kind === "error" ? "alert" : "status"} className={feedback.kind === "error" ? shared.error : shared.success}>{feedback.text}</p>}
    {uncertain && <button className={workbench.secondary} type="button" disabled={galleryLocked} onClick={onRefresh}>Consultar estado actual</button>}
    <section aria-label="Información operativa">
      <form className={activityStyles.inlineForm} onSubmit={submit}>
        <fieldset className={styles.formFields} disabled={pending || uncertain || galleryLocked}>
          <legend>Horarios y contacto</legend>
          {["contactPhone", "contactEmail"].map(field => <div className={shared.field} key={field}>
            <label htmlFor={`operational-${field}`}>{labels[field]}</label>
            <input id={`operational-${field}`} type={field === "contactEmail" ? "email" : "tel"} value={values[field]} onChange={event => { if (field === "contactEmail") setValid(event.target.validity.valid); setValues(old => ({ ...old, [field]: event.target.value })); }} />
          </div>)}
          <div className={`${shared.field} ${styles.full}`}><label htmlFor="operational-operationalNotices">Avisos operativos</label>
            <textarea id="operational-operationalNotices" rows="3" value={values.operationalNotices} onChange={event => setValues(old => ({ ...old, operationalNotices: event.target.value }))} /></div>
          <div className={styles.full}><OpeningHoursEditor initialValue={initial.openingHours} onChange={(value, isValid) => { setHoursValid(isValid); if (isValid) setValues(old => ({ ...old, openingHours: value })); }}>
            <button type="submit" className={workbench.button} disabled={pending || uncertain || galleryLocked || !valid || !hoursValid || !Object.keys(changes).length}>{pending ? "Guardando…" : "Guardar"}</button>
          </OpeningHoursEditor></div>
        </fieldset>
      </form>
    </section>
    <section className={workbench.panel} aria-labelledby="operational-services-title">
      <h2 className={workbench.subtitle} id="operational-services-title">Servicios del establecimiento</h2>
      {!info.services.length ? <p>No hay servicios configurados.</p> : <ul className={styles.services}>
        {info.services.map(item => <li className={styles.service} key={item.id}>
          <span>{item.name ?? item.type.name}</span><span className={styles.serviceType}>{item.type.name}</span>
          <label className={styles.availability}><input className={activityStyles.checkbox} type="checkbox" checked={item.available} disabled={pending || uncertain || galleryLocked}
            aria-label={`Disponible: ${item.name ?? item.type.name}`}
            onChange={event => { const available = event.target.checked; void mutate(options => saveAvailability(establishmentId, item.id, available, options), true); }} /> Disponible</label>
        </li>)}
      </ul>}
    </section>
    <EstablishmentGallery actor={actor} establishmentId={establishmentId} disabled={pending || uncertain}
      onLockChange={setGalleryLocked} onAccessError={onAccessError} />
  </div>;
}
