import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "react-router";
import { getCsrf } from "../../../auth/auth.js";
import { sessionKey } from "../../../auth/session.js";
import { useParkingAccess } from "../../../parking/useParkingAccess.js";
import { imageTypes, maxImageBytes, uploadImage } from "../../../imageUploads.js";
import { changeGallery, galleryKey, galleryOptions, readGallery, sameGallery, saveGallery } from "./gallery.js";
import GalleryImage from "./GalleryImage/GalleryImage.jsx";
import shared from "../../../workspace.module.css";
import styles from "./EstablishmentGallery.module.css";

export default function EstablishmentGallery({ actor, establishmentId, disabled, onLockChange, onAccessError }) {
  const client = useQueryClient(), query = useQuery(galleryOptions(actor.id, establishmentId));
  const denied = useParkingAccess(query.error, onAccessError);
  const [file, setFile] = useState(null), [pending, setPending] = useState(false), [check, setCheck] = useState(false), [notice, setNotice] = useState(null);
  const lock = useRef(false), request = useRef(null), input = useRef(null), stay = useRef(null);
  const blocker = useBlocker(pending || check), blocked = disabled || pending || check || query.isFetching || query.isError || denied;
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => {
    if (!pending && !check) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [pending, check]);

  async function execute(action, fileId) {
    const recover = action === "read";
    if (lock.current || disabled || (!recover && blocked)) return;
    if (action === "upload" && (!file || !imageTypes.includes(file.type) || file.size === 0 || file.size > maxImageBytes)) {
      setNotice({ error: true, text: "Selecciona una imagen JPEG, PNG o WebP no vacía de hasta 4 MiB." }); return;
    }
    lock.current = true; setPending(true); onLockChange(true); setNotice(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    const read = () => client.fetchQuery({ ...galleryOptions(actor.id, establishmentId),
      queryFn: ({ signal }) => readGallery(establishmentId, AbortSignal.any([signal, controller.signal])) });
    let uploaded = false, wrote = false, keepLocked = false;
    try {
      if (recover) {
        await read(); if (!current()) return;
        await client.invalidateQueries({ queryKey: ["establishments"] }); if (!current()) return;
        setCheck(false); setNotice({ text: "Galería consultada. Revisa su estado antes de realizar otra operación." });
      } else {
        const baseline = query.data;
        const csrf = await getCsrf({ signal: controller.signal }); if (!current()) return;
        let upload;
        if (action === "upload") { upload = await uploadImage("establishment", establishmentId, file, csrf, controller.signal); uploaded = true; if (!current()) return; }
        const persisted = await read(); if (!current()) return;
        if (!sameGallery(baseline, persisted)) {
          setNotice({ error: true, text: `La galería ha cambiado. Revisa las imágenes actuales antes de continuar.${uploaded ? " La imagen subida no se ha asociado." : ""}` });
        } else {
          const images = changeGallery(persisted, action, fileId, upload);
          wrote = true;
          const result = await saveGallery(establishmentId, images, csrf, controller.signal); if (!current()) return;
          client.setQueryData(galleryKey(actor.id, establishmentId), result);
          await read(); if (!current()) return;
          await client.invalidateQueries({ queryKey: ["establishments"] }); if (!current()) return;
          setNotice({ text: "Galería actualizada correctamente." });
        }
      }
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      keepLocked = recover ? check : uploaded || wrote || Boolean(error.uncertain);
      setCheck(keepLocked);
      setNotice({ error: true, text: recover ? "No se ha podido consultar la galería. Inténtalo de nuevo."
        : keepLocked ? "La operación no está completada o confirmada. Consulta la galería antes de continuar; no se repetirá automáticamente."
          : [400, 413, 415, 422].includes(error.status) ? "La imagen ha sido rechazada. Revisa su formato, contenido y tamaño."
            : "No se ha podido completar la operación. Consulta la galería antes de intentarlo de nuevo." });
    } finally {
      lock.current = false;
      if (current()) {
        setPending(false); onLockChange(keepLocked);
        if (action === "upload") { setFile(null); if (input.current) input.current.value = ""; }
      }
    }
  }
  return <section className={shared.panel} aria-labelledby="establishment-images" aria-busy={pending || query.isFetching}>
    <h2 className={shared.subtitle} id="establishment-images">Imágenes del establecimiento</h2>
    <p>Los cambios se guardan al usar cada control. Desvincular una imagen conserva el archivo y sus otras asociaciones.</p>
    {blocker.state === "blocked" && <section role="alertdialog" aria-modal="true" aria-label="Operación de imágenes pendiente" className={shared.confirmation}>
      <p>Consulta o completa la operación de imágenes antes de salir.</p><button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Continuar aquí</button>
    </section>}
    {pending && <p role="status">Procesando la galería…</p>}
    {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? shared.error : shared.success}>{notice.text}</p>}
    {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando imágenes…</p>
      : query.isError ? <p role="alert" className={shared.error}>{query.error.status === 404 ? "La galería no está disponible en este establecimiento." : "No se han podido cargar las imágenes."}</p>
        : !query.data.length ? <p>No hay imágenes asociadas.</p> : <ol className={styles.list} aria-label="Imágenes del establecimiento">
          {query.data.map((image, index) => <li key={image.fileId}>
            <h3>Imagen {index + 1}{image.isPrimary ? " · Principal" : ""}</h3>
            <GalleryImage image={image} establishmentId={establishmentId} position={index + 1} />
            <div className={shared.actions}>
              <button type="button" className={shared.secondary} disabled={blocked} onClick={() => execute("primary", image.fileId)}>{image.isPrimary ? "Quitar principal" : "Establecer como principal"}: imagen {index + 1}</button>
              <button type="button" className={shared.secondary} disabled={blocked || index === 0} onClick={() => execute("before", image.fileId)}>Mover antes: imagen {index + 1}</button>
              <button type="button" className={shared.secondary} disabled={blocked || index === query.data.length - 1} onClick={() => execute("after", image.fileId)}>Mover después: imagen {index + 1}</button>
              <button type="button" className={shared.secondary} disabled={blocked} onClick={() => execute("remove", image.fileId)}>Desvincular: imagen {index + 1}</button>
            </div>
          </li>)}
        </ol>}
    <button type="button" className={shared.secondary} disabled={disabled || pending || denied} onClick={() => execute("read")}>{check ? "Consultar estado de las imágenes" : query.isError ? "Reintentar galería" : "Actualizar galería"}</button>
    <form className={shared.fields} aria-label="Subir imagen del establecimiento" onSubmit={event => { event.preventDefault(); execute("upload"); }}>
      <div className={shared.field}><label htmlFor="establishment-image">Nueva imagen</label>
        <input ref={input} id="establishment-image" type="file" accept={imageTypes.join(",")} disabled={blocked} aria-describedby="establishment-image-help"
          onChange={event => { setFile(event.target.files[0] ?? null); setNotice(null); }} />
        <p id="establishment-image-help">JPEG, PNG o WebP. Máximo 4 MiB. La imagen se incorpora sin marcarla como principal.</p>
      </div><button type="submit" className={shared.button} disabled={blocked || !file}>Subir y asociar imagen</button>
    </form>
  </section>;
}
