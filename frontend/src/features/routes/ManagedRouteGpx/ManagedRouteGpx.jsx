import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { gpxTypes, maxGpxBytes, uploadGpx } from "../../fileUploads.js";
import { associateRouteGpx, detailOptions, routesKey } from "../../management/managedRoutes.js";
import GpxDownload from "../GpxDownload/GpxDownload.jsx";
import shared from "../../workspace.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";
import styles from "./ManagedRouteGpx.module.css";

const canManage = (actor, establishmentId, route) => establishmentId === null ? actor.administrativeRole === "general_administrator"
  : actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === establishmentId && route.responsibleEstablishmentId === establishmentId;

export default function ManagedRouteGpx({ actor, route, establishmentId, disabled, onLockChange, onAccessError, appearance = shared }) {
  const client = useQueryClient(), [file, setFile] = useState(null), [pending, setPending] = useState(false), [check, setCheck] = useState(false), [checked, setChecked] = useState(false), [notice, setNotice] = useState(null);
  const notify = useNotification();
  const lock = useRef(false), request = useRef(null), input = useRef(null);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  const allowed = canManage(actor, establishmentId, route), inputId = `route-${route.id}-gpx`;
  const administrative = establishmentId === null && actor.administrativeRole === "general_administrator";
  const blocked = disabled || pending || check;
  const validFile = file && (gpxTypes.includes(file.type) || (file.type === "" && /\.gpx$/iu.test(file.name))) && file.size > 0 && file.size <= maxGpxBytes;
  async function execute(recover = false) {
    if (lock.current || disabled || (!recover && (!allowed || check))) return;
    if (!recover && (!file || !(gpxTypes.includes(file.type) || (file.type === "" && /\.gpx$/iu.test(file.name))) || file.size === 0 || file.size > maxGpxBytes)) {
      setNotice({ error: true, text: "Selecciona un archivo GPX no vacío de hasta 4 MiB. Se admiten GPX 1.0 y 1.1." }); return;
    }
    lock.current = true; setPending(true); setNotice(null); setChecked(false); onLockChange(true);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    const read = () => {
      const options = detailOptions(actor.id, establishmentId, route.id);
      return client.fetchQuery({ ...options, queryFn: ({ signal }) => options.queryFn({ signal: AbortSignal.any([signal, controller.signal]) }) });
    };
    const invalidate = () => Promise.all([client.invalidateQueries({ queryKey: ["routes"] }), client.invalidateQueries({ queryKey: ["activities"] }),
      client.invalidateQueries({ queryKey: routesKey(actor.id, establishmentId), exact: true })]);
    let uploaded = false, keepLocked = check;
    try {
      if (recover) {
        await read(); if (!current()) return; await invalidate(); if (!current()) return;
        setChecked(true); setNotice({ text: "Estado consultado. Solo se informa de la existencia de GPX; la consulta no identifica el archivo ni confirma una sustitución incierta. Revisa el estado antes de continuar." });
      } else {
        const csrfToken = await getCsrf({ signal: controller.signal }); if (!current()) return;
        const before = await read(); if (!current()) return;
        if (!canManage(actor, establishmentId, before) || before.hasGpx !== route.hasGpx) {
          setNotice({ error: true, text: "La ruta o su responsabilidad han cambiado. Revisa su estado antes de subir el GPX." }); keepLocked = false; return;
        }
        // A browser can report an empty MIME for .gpx; use the accepted GPX MIME for multipart.
        const uploadFile = file.type ? file : new File([file], file.name, { type: "application/gpx+xml" });
        const upload = await uploadGpx(route.id, uploadFile, csrfToken, controller.signal); uploaded = true; if (!current()) return;
        const persisted = await read(); if (!current()) return;
        if (!canManage(actor, establishmentId, persisted) || persisted.hasGpx !== before.hasGpx) {
          setNotice({ error: true, text: "La ruta o su responsabilidad han cambiado. El GPX subido no se ha asociado." }); keepLocked = true; setCheck(true); return;
        }
        const updated = await associateRouteGpx(route.id, upload, { signal: controller.signal, csrfToken }); if (!current()) return;
        client.setQueryData(detailOptions(actor.id, establishmentId, route.id).queryKey, updated);
        await read(); if (!current()) return; await invalidate(); if (!current()) return;
        keepLocked = false; setCheck(false); notify?.({ type: "success", message: "GPX asociado correctamente. Estado actualizado." });
      }
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      keepLocked = recover || uploaded || Boolean(error.uncertain); setCheck(keepLocked);
      if (!keepLocked && ![400, 404, 409, 413, 415, 422].includes(error.status)) {
        notify?.({ type: "error", message: "No se ha podido subir el GPX. Inténtalo de nuevo." }); return;
      }
      setNotice({ error: true, text: recover ? "No se ha podido consultar el estado del GPX. Inténtalo de nuevo."
        : error.status === 409 ? "La ruta está protegida por reservas confirmadas o ha cambiado. No se ha completado la asociación; consulta su estado."
          : keepLocked ? "La operación no está completada o confirmada. Consulta el estado del GPX antes de continuar; no se repetirá automáticamente."
            : [400, 413, 415, 422].includes(error.status) ? "El GPX ha sido rechazado. Revisa su formato, contenido y tamaño."
              : error.status === 404 ? "La ruta ya no está disponible en este contexto." : "No se ha podido subir el GPX. Inténtalo de nuevo." });
    } finally {
      lock.current = false;
      if (current()) { setPending(false); onLockChange(keepLocked); if (!recover) { setFile(null); if (input.current) input.current.value = ""; } }
    }
  }
  return <section className={`${styles.panel} ${administrative ? styles.administrative : ""}`} aria-label="Gestión del GPX" aria-busy={pending}>
    <div className={route.hasGpx ? styles.fileRow : `${styles.fileRow} ${styles.empty}`}>
      <svg className={styles.icon} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h8l4 4v14H6zM14 3v5h5" />{route.hasGpx ? <path d="m9 15 2 2 4-4" /> : <path d="M12 18v-6m-3 3 3-3 3 3" />}</svg>
      <div className={styles.fileLabel}><span>{route.hasGpx ? "Archivo GPX asociado" : "No hay ningún archivo GPX asociado"}</span>{route.hasGpx && <span className={styles.available}>Disponible</span>}</div>
      {allowed && <><input ref={input} className={styles.fileInput} id={inputId} type="file" tabIndex={-1} aria-label={route.hasGpx ? "Sustituir archivo GPX" : "Adjuntar archivo GPX"} accept=".gpx,application/gpx+xml,application/xml,text/xml" disabled={blocked} aria-describedby={`${inputId}-help`} onChange={event => { setFile(event.target.files[0] ?? null); setNotice(null); }} />
        <button type="button" className={`${appearance.secondary} ${styles.select}`} disabled={blocked} onClick={() => input.current?.click()}><svg className={styles.buttonIcon} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{route.hasGpx ? <path d="M20 7v5h-5M4 17v-5h5M5 9a7 7 0 0 1 12-2l3 5M4 12l3 5a7 7 0 0 0 12-2" /> : <path d="M3 19V5h7l2 3h9l-3 11z" />}</svg>{route.hasGpx ? "Sustituir" : "Seleccionar archivo"}</button></>}
      {!route.hasGpx && <p id={`${inputId}-help`} className={styles.hint}>GPX 1.0 o 1.1 · Máximo 4 MiB</p>}
    </div>
    {route.hasGpx && <p id={`${inputId}-help`} className={styles.hint}>GPX 1.0 o 1.1 · Máximo 4 MiB</p>}
    {allowed && <form className={styles.form} aria-label="Adjuntar o sustituir GPX" onSubmit={event => { event.preventDefault(); execute(); }}>
      {file && <p className={styles.selected}>Archivo seleccionado: {file.name}</p>}
      {file && !validFile && !notice && <p role="alert" className={shared.fieldError}>Selecciona un archivo GPX no vacío de hasta 4 MiB. Se admiten GPX 1.0 y 1.1.</p>}
      <div className={styles.actions}>
        {administrative && <GpxDownload key={route.id} resourceId={route.id} hasGpx={route.hasGpx} disabled={disabled || pending} onAccessError={onAccessError} secondary />}
        <button type="submit" className={appearance.button} disabled={blocked || !validFile}>Guardar</button>
      </div>
    </form>}
    {pending && <p role="status">Procesando GPX…</p>}
    {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    {check && <><button type="button" className={appearance.secondary} disabled={disabled || pending} onClick={() => execute(true)}>Consultar estado del GPX</button>
      {checked && <button type="button" className={appearance.secondary} disabled={disabled || pending} onClick={() => { setCheck(false); setChecked(false); onLockChange(false); setNotice({ text: "Estado revisado. No se ha repetido ninguna carga ni asociación." }); }}>Continuar tras revisar el estado</button>}</>}
  </section>;
}
