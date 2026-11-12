import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { operationalFields, operationalKey, operationalOptions, saveAvailability, saveOperationalInfo } from "../operational.js";
import EstablishmentGallery from "./EstablishmentGallery/EstablishmentGallery.jsx";
import shared from "../../workspace.module.css";
import styles from "./OperationalPanel.module.css";

const labels = { openingHours: "Horarios", contactPhone: "Teléfono", contactEmail: "Correo electrónico", operationalNotices: "Avisos operativos" };
const formValues = info => Object.fromEntries(operationalFields.map(field => [field, info[field] ?? ""]));

export default function OperationalPanel({ actor, establishmentId, onAccessError }) {
  const [revision, setRevision] = useState(0);
  const query = useQuery(operationalOptions(actor.id, establishmentId));
  const denied = useParkingAccess(query.error, onAccessError);
  return <div className={styles.stack}>
    <p>Establecimiento <strong>{establishmentId}</strong></p>
    {denied ? <p role="status">Actualizando el acceso…</p>
      : query.isPending || query.isFetching ? <p role="status">Cargando información operativa…</p>
        : query.isError ? <section className={shared.panel}><p role="alert" className={shared.error}>
          {query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se ha podido cargar la información operativa."}</p>
          <button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar</button></section>
          : <OperationalEditor key={revision} actor={actor} establishmentId={establishmentId} initial={query.data} onAccessError={onAccessError}
            onRefresh={async () => { const result = await query.refetch(); if (result.isSuccess) setRevision(value => value + 1); }} />}
  </div>;
}

function OperationalEditor({ actor, establishmentId, initial, onAccessError, onRefresh }) {
  const client = useQueryClient(), [info, setInfo] = useState(initial), [values, setValues] = useState(() => formValues(initial));
  const [feedback, setFeedback] = useState(null), [uncertain, setUncertain] = useState(false), [pending, setPending] = useState(false), [galleryLocked, setGalleryLocked] = useState(false);
  const request = useRef(null), busy = useRef(false);
  useEffect(() => () => request.current?.abort(), []);

  async function mutate(action) {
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
      setFeedback({ kind: "success", text: "Cambios guardados." });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain));
      setFeedback({ kind: "error", text: error.uncertain ? "No se ha podido confirmar el cambio. Consulta el estado actual antes de volver a intentarlo."
        : error.status === 404 ? "El establecimiento o servicio ya no está disponible. Consulta el estado actual."
          : error.status === 422 ? "Los datos no son válidos. Revisa los campos e inténtalo de nuevo."
            : "No se ha podido guardar. Comprueba la conexión e inténtalo de nuevo." });
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }

  function submit(event) {
    event.preventDefault();
    const changes = Object.fromEntries(operationalFields.map(field => [field, values[field].trim() ? values[field] : null])
      .filter(([field, value]) => value !== info[field]));
    if (!Object.keys(changes).length) { setFeedback({ kind: "error", text: "No hay cambios que guardar." }); return; }
    void mutate(options => saveOperationalInfo(establishmentId, changes, options));
  }
  return <div className={styles.stack}>
    {feedback && <p role={feedback.kind === "error" ? "alert" : "status"} className={feedback.kind === "error" ? shared.error : shared.success}>{feedback.text}</p>}
    {uncertain && <button className={shared.secondary} type="button" disabled={galleryLocked} onClick={onRefresh}>Consultar estado actual</button>}
    <section className={shared.panel} aria-labelledby="operational-form-title">
      <h2 className={shared.subtitle} id="operational-form-title">Datos operativos</h2>
      <p className={styles.note}>Deja un campo vacío para eliminar su contenido.</p>
      <form onSubmit={submit}>
        <fieldset className={shared.fields} disabled={pending || uncertain || galleryLocked}>
          <legend>Horarios y contacto</legend>
          {operationalFields.map(field => <div className={shared.field} key={field}>
            <label htmlFor={`operational-${field}`}>{labels[field]}</label>
            {field === "openingHours" || field === "operationalNotices"
              ? <textarea className={styles.textarea} id={`operational-${field}`} rows="3" value={values[field]} onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} />
              : <input id={`operational-${field}`} type={field === "contactEmail" ? "email" : "tel"} value={values[field]} onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} />}
          </div>)}
        </fieldset>
        <button type="submit" className={shared.button} disabled={pending || uncertain || galleryLocked}>{pending ? "Guardando…" : "Guardar información"}</button>
      </form>
    </section>
    <section className={shared.panel} aria-labelledby="operational-services-title">
      <h2 className={shared.subtitle} id="operational-services-title">Servicios del establecimiento</h2>
      <p className={styles.note}>La disponibilidad operativa no representa plazas ni reservas de aparcamiento.</p>
      {!info.services.length ? <p>No hay servicios configurados.</p> : <ul className={styles.services}>
        {info.services.map(item => <li className={styles.service} key={item.id}>
          <h3>{item.name ?? item.type.name}</h3><p>Tipo: {item.type.name}</p>
          {item.description && <p>{item.description}</p>}
          <p>Estado: {item.available ? "Disponible" : "No disponible"}</p>
          <button type="button" className={shared.secondary} disabled={pending || uncertain || galleryLocked}
            onClick={() => void mutate(options => saveAvailability(establishmentId, item.id, !item.available, options))}>
            {item.available ? "Marcar no disponible" : "Marcar disponible"}<span className={styles.srOnly}>: {item.name ?? item.type.name}</span>
          </button>
        </li>)}
      </ul>}
    </section>
    <EstablishmentGallery actor={actor} establishmentId={establishmentId} disabled={pending || uncertain}
      onLockChange={setGalleryLocked} onAccessError={onAccessError} />
  </div>;
}
