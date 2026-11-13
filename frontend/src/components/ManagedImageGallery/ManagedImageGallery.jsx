import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../features/auth/auth.js";
import { sessionKey } from "../../features/auth/session.js";
import { useParkingAccess } from "../../features/parking/useParkingAccess.js";
import { imageTypes, maxImageBytes, uploadImage } from "../../features/imageUploads.js";
import { changeGallery, galleryInvalidationKeys, galleryKey, galleryOptions, sameGallery, saveGallery } from "./gallery.js";
import GalleryImage from "./GalleryImage/GalleryImage.jsx";
import shared from "../../features/workspace.module.css";
import styles from "./ManagedImageGallery.module.css";

export default function ManagedImageGallery({ actor, resourceType, resourceId, disabled = false, canRead = true, canEdit = true, verifyAccess, onLockChange, onAccessError }) {
  const client = useQueryClient(), query = useQuery({ ...galleryOptions(resourceType, actor.id, resourceId), enabled: canRead });
  const denied = useParkingAccess(query.error, onAccessError);
  const [file, setFile] = useState(null), [pending, setPending] = useState(false), [check, setCheck] = useState(false), [notice, setNotice] = useState(null);
  const lock = useRef(false), request = useRef(null), input = useRef(null);
  const label = { route: "de la ruta", establishment: "del establecimiento", event: "del evento", ride: "de la salida", merchandise: "del producto" }[resourceType];
  const inputId = `${resourceType}-${resourceId}-image`, product = resourceType === "merchandise";
  const items = product ? query.data?.images : query.data, primaryRequired = product && query.data?.publicationStatus === "published";
  const blocked = disabled || !canRead || !canEdit || pending || check || query.isFetching || query.isError || denied;
  const invalidate = () => Promise.all(galleryInvalidationKeys(resourceType, actor.id).map(queryKey => client.invalidateQueries({ queryKey })));
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);

  async function execute(action, fileId) {
    const recover = action === "read";
    if (lock.current || disabled || (recover ? !canRead && !check : blocked)) return;
    if (action === "upload" && (!file || !imageTypes.includes(file.type) || file.size === 0 || file.size > maxImageBytes)) {
      setNotice({ error: true, text: "Selecciona una imagen JPEG, PNG o WebP no vacía de hasta 4 MiB." }); return;
    }
    lock.current = true; setPending(true); onLockChange(true); setNotice(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    const read = async () => {
      const options = galleryOptions(resourceType, actor.id, resourceId);
      const result = await client.fetchQuery({ ...options, queryFn: ({ signal }) => options.queryFn({ signal: AbortSignal.any([signal, controller.signal]) }) });
      controller.signal.throwIfAborted(); return product ? result.images : result;
    };
    let uploaded = false, wrote = false, keepLocked = false;
    try {
      if (recover) {
        const access = verifyAccess ? await verifyAccess(controller.signal) : { canRead, canEdit }; if (!current()) return;
        if (access.canRead) await read(); if (!current()) return;
        await invalidate(); if (!current()) return;
        setCheck(false); setNotice({ text: access.canRead ? "Galería consultada. Revisa su estado antes de realizar otra operación." : "Permisos actualizados. La galería ya no está disponible en este contexto." });
      } else {
        const baseline = items;
        const csrf = await getCsrf({ signal: controller.signal }); if (!current()) return;
        let upload;
        if (action === "upload") { upload = await uploadImage(resourceType, resourceId, file, csrf, controller.signal); uploaded = true; if (!current()) return; }
        const access = verifyAccess ? await verifyAccess(controller.signal) : { canRead, canEdit }; if (!current()) return;
        if (!access.canEdit) {
          if (access.canRead) await read(); if (!current()) return;
          setNotice({ error: true, text: `Ya no tienes permiso para modificar esta galería.${uploaded ? " La imagen subida no se ha asociado." : ""}` }); return;
        }
        const persisted = await read(); if (!current()) return;
        if (!sameGallery(baseline, persisted)) {
          setNotice({ error: true, text: `La galería ha cambiado. Revisa las imágenes actuales antes de continuar.${uploaded ? " La imagen subida no se ha asociado." : ""}` });
        } else {
          const images = changeGallery(persisted, action, fileId, upload, product && persisted.length === 0);
          if (product && client.getQueryData(galleryKey(resourceType, actor.id, resourceId)).publicationStatus === "published" && !images.some(image => image.isPrimary)) {
            setNotice({ error: true, text: "Un producto publicado debe conservar una imagen principal. Establece otra principal antes de desvincular la actual." }); return;
          }
          wrote = true;
          const result = await saveGallery(resourceType, resourceId, images, csrf, controller.signal); if (!current()) return;
          if (!product) client.setQueryData(galleryKey(resourceType, actor.id, resourceId), result);
          await read(); if (!current()) return;
          await invalidate(); if (!current()) return;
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
  return <section className={shared.panel} aria-labelledby={`${inputId}-title`} aria-busy={pending || query.isFetching}>
    <h2 className={shared.subtitle} id={`${inputId}-title`}>Imágenes {label}</h2>
    {canEdit ? <p>Los cambios se guardan al usar cada control. Desvincular una imagen conserva el archivo y sus otras asociaciones.</p>
      : <p>Consulta de imágenes. No dispones de edición en este contexto.</p>}
    {primaryRequired && <p>El producto publicado debe conservar una principal. Para desvincularla, establece antes otra imagen como principal.</p>}
    {pending && <p role="status">Procesando la galería…</p>}
    {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? shared.error : shared.success}>{notice.text}</p>}
    {!canRead ? <p>La galería no está disponible en este contexto.</p> : denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando imágenes…</p>
      : query.isError ? <p role="alert" className={shared.error}>{query.error.status === 404 ? "La galería no está disponible en este contexto." : "No se han podido cargar las imágenes."}</p>
        : !items.length ? <p>No hay imágenes asociadas.</p> : <ol className={styles.list} aria-label={`Imágenes ${label}`}>
          {items.map((image, index) => <li key={image.fileId}>
            <h3>Imagen {index + 1}{image.isPrimary ? " · Principal" : ""}</h3>
            <GalleryImage image={image} resourceType={resourceType} resourceId={resourceId} label={label} position={index + 1} />
            {canEdit && <div className={shared.actions}>
              <button type="button" className={shared.secondary} disabled={blocked || (primaryRequired && image.isPrimary)} onClick={() => execute("primary", image.fileId)}>{image.isPrimary ? "Quitar principal" : "Establecer como principal"}: imagen {index + 1}</button>
              <button type="button" className={shared.secondary} disabled={blocked || index === 0} onClick={() => execute("before", image.fileId)}>Mover antes: imagen {index + 1}</button>
              <button type="button" className={shared.secondary} disabled={blocked || index === items.length - 1} onClick={() => execute("after", image.fileId)}>Mover después: imagen {index + 1}</button>
              <button type="button" className={shared.secondary} disabled={blocked || (primaryRequired && image.isPrimary)} onClick={() => execute("remove", image.fileId)}>Desvincular: imagen {index + 1}</button>
            </div>}
          </li>)}
        </ol>}
    <button type="button" className={shared.secondary} disabled={disabled || pending || denied || (!canRead && !check)} onClick={() => execute("read")}>{check ? "Consultar estado de las imágenes" : query.isError ? "Reintentar galería" : "Actualizar galería"}</button>
    {canEdit && canRead && <form className={shared.fields} aria-label={`Subir imagen ${label}`} onSubmit={event => { event.preventDefault(); execute("upload"); }}>
      <div className={shared.field}><label htmlFor={inputId}>Nueva imagen</label>
        <input ref={input} id={inputId} type="file" accept={imageTypes.join(",")} disabled={blocked} aria-describedby={`${inputId}-help`}
          onChange={event => { setFile(event.target.files[0] ?? null); setNotice(null); }} />
        <p id={`${inputId}-help`}>JPEG, PNG o WebP. Máximo 4 MiB. {product && !items?.length ? "La primera imagen se incorpora como principal." : "La imagen se incorpora sin marcarla como principal."}</p>
      </div><button type="submit" className={shared.button} disabled={blocked || !file}>Subir y asociar imagen</button>
    </form>}
  </section>;
}
