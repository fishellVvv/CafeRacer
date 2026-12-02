import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../features/auth/auth.js";
import { sessionKey } from "../../features/auth/session.js";
import { useParkingAccess } from "../../features/parking/useParkingAccess.js";
import { imageTypes, maxImageBytes, uploadImage } from "../../features/fileUploads.js";
import { imageContentUrl } from "../../features/imageGalleries.js";
import { galleryInvalidationKeys, galleryKey, galleryOptions, sameGallery, saveGallery } from "./gallery.js";
import GalleryImage from "./GalleryImage/GalleryImage.jsx";
import AccountDialog from "../../features/account/AccountDialog.jsx";
import shared from "../../features/workspace.module.css";
import styles from "./ManagedImageGallery.module.css";
import links from "../../features/account/AccountSummaryPage/AccountSummaryPage.module.css";
import photo from "../PhotoCarousel/PhotoCarousel.module.css";
import useThumbnailNavigation from "../PhotoCarousel/useThumbnailNavigation.js";
import useHorizontalSwipe from "../PhotoCarousel/useHorizontalSwipe.js";
import thumbnail from "../../features/merchandise/MerchandiseDetailPage.module.css";
import { useNotification } from "../../app/NotificationProvider/useNotification.js";

const proofLifetime = 60 * 60 * 1000;
const labels = { route: "de la ruta", establishment: "del establecimiento", event: "del evento", ride: "de la salida", merchandise: "del producto" };
const asDraft = items => items.map(item => ({ ...item, key: item.fileId }));
const composition = items => items.map(item => ({
  ...(item.upload ?? { fileId: item.fileId }), isPrimary: item.isPrimary, sortOrder: item.sortOrder,
}));
const invalidFile = file => !imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes;

export default function ManagedImageGallery({ actor, resourceType, resourceId, disabled = false, canRead = true, canEdit = true, verifyAccess, onLockChange, onAccessError, appearance = shared, directEditor = false, directEditorButton = false, directViewer = false }) {
  const client = useQueryClient(), notify = useNotification();
  const options = galleryOptions(resourceType, actor.id, resourceId);
  const query = useQuery({ ...options, enabled: canRead });
  const denied = useParkingAccess(query.error, onAccessError);
  const product = resourceType === "merchandise";
  const items = (product ? query.data?.images : query.data) ?? [];
  const [editor, setEditor] = useState(false), [changes, setChanges] = useState(null), [selection, setSelection] = useState(null);
  const [pending, setPending] = useState(false), [reconcile, setReconcile] = useState(null), [uncertainFile, setUncertainFile] = useState(null), [expiredFile, setExpiredFile] = useState(null);
  const [notice, setNotice] = useState(null), [stale, setStale] = useState(false);
  const [removing, setRemoving] = useState(null);
  const opener = useRef(null), removeOpener = useRef(null), input = useRef(null), request = useRef(null), urls = useRef(new Set()), serial = useRef(0);
  const draft = changes?.items ?? asDraft(items);
  const baseline = changes?.baseline ?? items;
  const dirty = Boolean(changes) && !sameGallery(draft, baseline);
  const locked = pending || Boolean(reconcile);
  const primaryRequired = product && query.data?.publicationStatus === "published";
  const valid = !primaryRequired || draft.some(item => item.isPrimary);
  const editable = canRead && canEdit && !disabled && !denied && !locked && !stale && !query.isError && !query.isFetching && query.isSuccess;
  const selected = draft.some(item => item.key === selection) ? selection : draft[0]?.key;
  const index = draft.findIndex(item => item.key === selected), image = draft[index];
  const visible = editor && canRead && !denied;
  const { viewport, track, region, previous, next, edges, update, move: moveStrip, onKeyDown } =
    useThumbnailNavigation(draft.length + Number(canEdit), true, visible && query.isSuccess);
  const swipe = useHorizontalSwipe(moveStrip);

  useEffect(() => {
    const previews = urls.current;
    return () => {
      request.current?.abort();
      for (const url of previews) URL.revokeObjectURL(url);
      previews.clear();
      onLockChange?.(false);
    };
  }, [onLockChange]);
  useEffect(() => { onLockChange?.(visible && (dirty || locked)); }, [visible, dirty, locked, onLockChange]);
  useEffect(() => {
    if (!visible || (!dirty && !locked)) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [visible, dirty, locked]);
  useEffect(() => {
    if (visible && selected) track.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [visible, selected, index, track]);

  function release(url) {
    if (url && urls.current.delete(url)) URL.revokeObjectURL(url);
  }
  function report(text, error = true) { setNotice({ text, error }); }
  function reset() {
    for (const url of urls.current) release(url);
    setChanges(null);
    setSelection(null);
    setUncertainFile(null);
    setExpiredFile(null);
    setReconcile(null);
    setStale(false);
    setRemoving(null);
    setNotice(null);
  }
  function open(event) {
    opener.current = event.currentTarget;
    reset();
    setEditor(true);
  }
  function close() {
    if (request.current || reconcile) return;
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    reset();
    setEditor(false);
  }
  function edit(items) { setChanges({ baseline, items }); }
  function reorder(delta) {
    if (!editable || index < 0 || !draft[index + delta]) return;
    const items = [...draft], other = index + delta;
    items[index] = { ...draft[other], sortOrder: image.sortOrder };
    items[other] = { ...image, sortOrder: draft[other].sortOrder };
    setSelection(selected);
    edit(items);
  }
  function remove(item) {
    if (!editable || !item || (primaryRequired && item.isPrimary && item.key !== uncertainFile && item.key !== expiredFile)) return;
    release(item.url);
    const items = draft.filter(candidate => candidate.key !== item.key);
    edit(items);
    setSelection(items[Math.min(draft.indexOf(item), items.length - 1)]?.key);
    if (uncertainFile === item.key) { setUncertainFile(null); setNotice(null); }
    if (expiredFile === item.key) { setExpiredFile(null); setNotice(null); }
  }
  function add(event) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!editable || !files.length) return;
    if (files.some(invalidFile)) {
      report("Selecciona una imagen JPEG, PNG o WebP no vacía de hasta 4 MiB.");
      return;
    }
    const items = [...draft];
    for (const file of files) {
      const url = URL.createObjectURL?.(file);
      if (url) urls.current.add(url);
      let sortOrder = (items.at(-1)?.sortOrder ?? -1) + 1;
      if (sortOrder > 2147483647) {
        const used = new Set(items.map(item => item.sortOrder));
        sortOrder = 0;
        while (used.has(sortOrder)) sortOrder++;
      }
      items.push({ key: `new-${++serial.current}`, file, url, sortOrder, isPrimary: items.length === 0 });
    }
    edit(items.sort((left, right) => left.sortOrder - right.sortOrder));
    setSelection(items.find(item => item.file === files[0])?.key);
    if (!uncertainFile && !expiredFile) setNotice(null);
  }

  async function read(signal) {
    const result = await client.fetchQuery({ ...options, queryFn: context => options.queryFn({ signal: AbortSignal.any([context.signal, signal]) }) });
    signal.throwIfAborted();
    return result;
  }

  async function execute(recover = false) {
    if (request.current || (recover ? !reconcile || denied : !editable || !dirty || !valid || uncertainFile || expiredFile)) return;
    const controller = new AbortController(), { signal } = controller;
    request.current = controller;
    setPending(true);
    onLockChange?.(true);
    setNotice(null);
    const source = client.getQueryData(sessionKey);
    const active = () => !signal.aborted && client.getQueryData(sessionKey) === source;
    const access = () => verifyAccess ? verifyAccess(signal) : { canRead, canEdit };
    const associations = data => product ? data.images : data;
    const checkBaseline = data => {
      if (!sameGallery(baseline, associations(data))) {
        setStale(true);
        report("La galería ha cambiado. Cierra el editor y revisa la versión actual antes de continuar.");
        return false;
      }
      if (product && data.publicationStatus === "published" && !draft.some(item => item.isPrimary)) {
        report("Un producto publicado debe conservar una imagen principal.");
        return false;
      }
      return true;
    };
    async function finish() {
      await Promise.all(galleryInvalidationKeys(resourceType, actor.id).map(queryKey => client.invalidateQueries({ queryKey })));
      if (!active()) return;
      reset();
      notify?.({ type: "success", message: "Galería actualizada correctamente." });
    }
    let uploading, submitted;
    try {
      if (recover) {
        const permissions = await access();
        if (!active()) return;
        if (!permissions.canRead) {
          reset();
          setStale(true);
          report("La galería ya no está disponible en este contexto.");
          return;
        }
        const persisted = associations(await read(signal));
        if (!active()) return;
        if (sameGallery(reconcile, persisted)) await finish();
        else {
          setReconcile(null);
          if (!sameGallery(baseline, persisted)) {
            setStale(true);
            report("La galería ha cambiado. Cierra el editor y revisa la versión actual antes de continuar.");
          } else report("Galería consultada. Puedes revisar el borrador antes de guardar.", false);
        }
        return;
      }

      const csrf = await getCsrf({ signal });
      if (!active()) return;
      const permissions = await access();
      if (!active()) return;
      if (!permissions.canEdit) {
        reset();
        setStale(true);
        report("Ya no tienes permiso para modificar esta galería.");
        return;
      }
      const initial = await read(signal);
      if (!active() || !checkBaseline(initial)) return;

      const next = draft.map(item => ({ ...item }));
      const expired = () => next.find(item => item.upload && Date.now() >= item.expiresAt);
      const reportExpiry = item => {
        setExpiredFile(item.key);
        setSelection(item.key);
        report(`El comprobante de ${item.file.name} ha caducado. Descarta esa imagen y vuelve a seleccionarla.`);
      };
      if (expired()) { reportExpiry(expired()); return; }
      const fresh = next.filter(item => item.file && !item.upload);
      for (const item of fresh) {
        uploading = item;
        const started = Date.now();
        const upload = await uploadImage(resourceType, resourceId, item.file, csrf, signal);
        if (!active()) return;
        item.upload = upload;
        item.expiresAt = started + proofLifetime;
        setChanges({ baseline, items: next.map(entry => ({ ...entry })) });
        uploading = null;
      }
      if (fresh.length) {
        const latestAccess = await access();
        if (!active()) return;
        if (!latestAccess.canEdit) {
          reset();
          setStale(true);
          report("Ya no tienes permiso para modificar esta galería. La imagen subida no se ha asociado.");
          return;
        }
        const latest = await read(signal);
        if (!active() || !checkBaseline(latest)) return;
      }
      if (expired()) { reportExpiry(expired()); return; }
      const images = composition(next);
      submitted = images.map(({ fileId, sortOrder, isPrimary }) => ({ fileId, sortOrder, isPrimary }));
      const result = await saveGallery(resourceType, resourceId, images, csrf, signal);
      if (!active()) return;
      if (!sameGallery(submitted, result)) {
        setReconcile(submitted);
        report("No se ha podido confirmar el guardado. Consulta la galería antes de continuar.");
        return;
      }
      if (!product) client.setQueryData(galleryKey(resourceType, actor.id, resourceId), result);
      const persisted = associations(await read(signal));
      if (!active()) return;
      if (!sameGallery(submitted, persisted)) {
        setStale(true);
        report("La galería ha cambiado después del guardado. Cierra el editor y revisa la versión actual.");
        return;
      }
      await finish();
    } catch (error) {
      if (!active()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      if (recover && error.status === 404) {
        reset();
        setEditor(false);
        notify?.({ type: "error", message: "La galería ya no está disponible en este contexto." });
      } else if (recover) report("No se ha podido consultar la galería. Inténtalo de nuevo.");
      else if (uploading && error.uncertain) {
        setUncertainFile(uploading.key);
        setSelection(uploading.key);
        report(`No se ha podido confirmar la subida de ${uploading.file.name}. Descarta esta imagen o abandona el borrador.`);
      } else if (submitted && (error.uncertain || !error.status || error.status >= 500)) {
        setReconcile(submitted);
        report("No se ha podido confirmar el guardado. Consulta la galería antes de continuar.");
      } else if (uploading && [400, 413, 415, 422].includes(error.status)) {
        report("La imagen ha sido rechazada. Revisa su formato, contenido y tamaño.");
      } else report("No se ha podido completar el guardado. Se conservan el borrador y las subidas confirmadas.");
    } finally {
      request.current = null;
      if (active()) setPending(false);
    }
  }

  const label = labels[resourceType], title = canEdit ? "Editar galería" : "Ver galería";
  const name = image?.isPrimary ? "Quitar principal" : "Establecer como principal";
  const renderImage = (item, position, variant) => <GalleryImage key={item.key}
    src={item.file ? item.url : imageContentUrl(item.fileId, resourceType, resourceId, variant)}
    alt={variant === "thumbnail" ? "" : `${item.isPrimary ? "Imagen principal" : `Imagen ${position}`} ${label} ${resourceId}`} />;
  return <section className={directEditor ? undefined : appearance.panel} aria-label={`Imágenes ${label}`}>
    {!directEditor && <h2 className={appearance.subtitle}>Imágenes {label}</h2>}
    {canRead && (canEdit || directViewer) && <button type="button" className={directEditor && !directEditorButton ? `${links.link} ${styles.linkButton}` : appearance.secondary}
      disabled={disabled || denied} onClick={open}>{title}</button>}
    {visible && <AccountDialog eyebrow={product ? "Administración general" : "Gestión de establecimientos"} title={title}
      titleId={`${resourceType}-${resourceId}-editor`} opener={opener} pending={locked} onClose={close} wide>
      <div data-gallery-navigation />
      {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? shared.error : undefined}>{notice.text}</p>}
      <span className={photo.announcement} role="status">{pending ? "Procesando la galería…" : ""}</span>
      {query.isPending && <p role="status">Cargando imágenes…</p>}
      {query.isError && !locked && <><p role="alert">No se han podido cargar las imágenes.</p>
        <button type="button" className={appearance.secondary} onClick={() => query.refetch()}>Reintentar galería</button></>}
      {(query.isSuccess || changes) && <div className={styles.editorContainer}>
        <div className={styles.editorLayout}>
          <div className={styles.mainViewer}>{image ? renderImage(image, index + 1, "large") : <p>No hay imágenes asociadas.</p>}</div>
          <section ref={region} tabIndex={0} className={`${thumbnail.carousel} ${styles.strip}`} aria-label={`Imágenes ${label}`} aria-roledescription="carrusel" onKeyDown={onKeyDown}>
            <div className={`${thumbnail.thumbnailViewport} ${styles.stripViewport}`} ref={viewport} onScroll={update} {...swipe}>
              <ul className={`${thumbnail.thumbnails} ${styles.stripTrack}`} ref={track} aria-label={`Miniaturas ${label}`} onLoadCapture={update}>
                {draft.map((item, i) => <li key={item.key}>
                  <button type="button" className={`${thumbnail.thumbnail} ${styles.thumb}`} aria-label={`Imagen ${i + 1}${item.isPrimary ? " principal" : ""}`}
                    aria-pressed={selected === item.key} onClick={() => setSelection(item.key)}>
                    {renderImage(item, i + 1, "thumbnail")}
                    {item.isPrimary && <span className={styles.star} aria-hidden="true">★</span>}
                  </button>
                </li>)}
                {canEdit && <li><button type="button" className={`${thumbnail.thumbnail} ${styles.add}`} aria-label="Añadir imágenes"
                  disabled={!editable} onClick={() => input.current?.click()}>+</button></li>}
              </ul>
            </div>
            {!edges.start && <button ref={previous} type="button" className={`${photo.control} ${photo.previous} ${styles.previous}`} aria-label="Ver fotografías anteriores" onClick={() => moveStrip(-1)} />}
            {!edges.end && <button ref={next} type="button" className={`${photo.control} ${photo.next} ${styles.next}`} aria-label="Ver fotografías siguientes" onClick={() => moveStrip(1)} />}
          </section>
        </div>
        {canEdit && <div className={styles.toolbar}>
          <div className={styles.tools}>
            <button type="button" className={`${styles.icon} ${image?.isPrimary ? styles.primarySelected : ""}`} title={name} aria-label={name} aria-pressed={Boolean(image?.isPrimary)}
              disabled={!editable || !image || (primaryRequired && image.isPrimary)}
              onClick={() => edit(draft.map(item => ({ ...item, isPrimary: item.key === selected && !image.isPrimary })))}>★</button>
            <button type="button" className={`${styles.icon} ${styles.earlier}`} title="Adelantar imagen" aria-label="Adelantar imagen" disabled={!editable || index <= 0} onClick={() => reorder(-1)} />
            <button type="button" className={`${styles.icon} ${styles.later}`} title="Retrasar imagen" aria-label="Retrasar imagen" disabled={!editable || index < 0 || index === draft.length - 1} onClick={() => reorder(1)} />
            <button type="button" className={`${styles.icon} ${styles.delete}`} title={image?.file ? "Descartar imagen" : "Desvincular imagen"} aria-label={image?.file ? "Descartar imagen" : "Desvincular imagen"}
              disabled={!editable || !image || (primaryRequired && image.isPrimary && image.key !== uncertainFile && image.key !== expiredFile)} onClick={event => { removeOpener.current = event.currentTarget; setRemoving(image.key); }}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7" /></svg>
            </button>
          </div>
          <button type="button" className={`${appearance.button} ${styles.save}`} disabled={!editable || !dirty || !valid || Boolean(uncertainFile || expiredFile)} onClick={() => execute()}><span>{pending ? "Procesando..." : "Guardar"}</span></button>
        </div>}
      </div>}
      {canEdit && <input ref={input} className={styles.fileInput} type="file" multiple tabIndex={-1} accept={imageTypes.join(",")} aria-label="Nuevas imágenes" disabled={!editable} onChange={add} />}
      {!valid && !notice && <p role="alert">Un producto publicado debe conservar una imagen principal.</p>}
      {uncertainFile && selected !== uncertainFile && <button type="button" className={appearance.secondary}
        disabled={!editable} onClick={() => remove(draft.find(item => item.key === uncertainFile))}>Descartar imagen de subida incierta</button>}
      {reconcile && <button type="button" className={appearance.secondary} disabled={pending} onClick={() => execute(true)}>Consultar estado de las imágenes</button>}
      {removing && <AccountDialog eyebrow={product ? "Administración general" : "Gestión de establecimientos"} title="Eliminar imagen" titleId={`${resourceType}-${resourceId}-remove`} opener={removeOpener} onClose={() => setRemoving(null)}>
        <p>¿Quieres retirar esta imagen de la galería?</p>
        <div className={styles.confirmActions}>
          <button type="button" className={appearance.secondary} onClick={() => setRemoving(null)}>Volver</button>
          <button type="button" className={`${appearance.secondary} ${styles.confirmDelete}`} onClick={() => { remove(draft.find(item => item.key === removing)); setRemoving(null); }}>Eliminar</button>
        </div>
      </AccountDialog>}
    </AccountDialog>}
  </section>;
}
