import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../auth/auth.js";
import { sessionKey } from "../../../auth/session.js";
import { detailOptions, key } from "../adminMerchandise.js";
import { associateImage } from "./imageUpload.js";
import { imageTypes, maxImageBytes, uploadImage } from "../../../imageUploads.js";
import shared from "../../../workspace.module.css";

export default function FirstProductImage({ product, actor, disabled, onLockChange, onAccessError }) {
  const client = useQueryClient(), [file, setFile] = useState(null), [phase, setPhase] = useState("idle"), [notice, setNotice] = useState(null);
  const lock = useRef(false), request = useRef(null), input = useRef(null);
  const eligible = product.publicationStatus === "draft" && product.images.length === 0;
  const pending = phase === "pending" || phase === "checking";
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  async function invalidate() {
    await Promise.all([client.invalidateQueries({ queryKey: [...key(actor.id), "list"] }), client.invalidateQueries({ queryKey: ["merchandise"] })]);
  }
  async function execute(recover = false) {
    if (lock.current || disabled || (!recover && (!eligible || phase === "check"))) return;
    if (!recover && (!file || !imageTypes.includes(file.type) || file.size === 0 || file.size > maxImageBytes)) {
      setNotice({ error: true, text: "Selecciona una imagen JPEG, PNG o WebP no vacía de hasta 4 MiB." }); return;
    }
    lock.current = true; onLockChange(true); setPhase(recover ? "checking" : "pending"); setNotice(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    let uploaded = false;
    try {
      if (recover) {
        await client.fetchQuery(detailOptions(actor.id, product.id)); if (!current()) return;
        await invalidate(); if (!current()) return;
        setNotice({ text: "Estado consultado. Revisa las imágenes del producto antes de iniciar otra carga." });
      } else {
        const csrf = await getCsrf({ signal: controller.signal }); if (!current()) return;
        const upload = await uploadImage("merchandise", product.id, file, csrf, controller.signal); uploaded = true; if (!current()) return;
        const persisted = await client.fetchQuery(detailOptions(actor.id, product.id)); if (!current()) return;
        if (persisted.publicationStatus !== "draft" || persisted.images.length > 0) {
          await invalidate(); if (!current()) return;
          setNotice({ error: true, text: "El producto ha cambiado. No se ha sustituido su galería ni completado la incorporación de la imagen subida." });
        } else {
          await associateImage(product.id, upload, csrf, controller.signal); if (!current()) return;
          await client.fetchQuery(detailOptions(actor.id, product.id)); if (!current()) return;
          await invalidate(); if (!current()) return;
          setNotice({ text: "Imagen principal incorporada. Detalle actualizado." });
        }
      }
      setPhase("idle"); onLockChange(false);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      const check = recover || uploaded || error.uncertain;
      setPhase(check ? "check" : "idle"); onLockChange(Boolean(check));
      setNotice({ error: true, text: recover ? "No se ha podido consultar el estado. Inténtalo de nuevo antes de continuar."
        : uploaded ? "La incorporación no está completada o confirmada. Consulta el estado del producto antes de continuar; la carga no se repetirá automáticamente."
          : error.uncertain ? "No se conoce el resultado de la carga. Consulta el estado del producto antes de continuar."
            : [400, 413, 415, 422].includes(error.status) ? "La carga ha sido rechazada. Revisa el formato, el contenido y el tamaño de la imagen."
              : error.status === 404 ? "El producto ya no está disponible." : "No se ha podido cargar la imagen. Inténtalo de nuevo." });
    } finally {
      lock.current = false;
      if (!controller.signal.aborted && !recover) { setFile(null); if (input.current) input.current.value = ""; }
    }
  }
  return <div>
    {eligible && <form className={shared.fields} aria-label="Incorporar primera imagen principal" onSubmit={event => { event.preventDefault(); execute(); }}>
      <div className={shared.field}><label htmlFor="first-product-image">Primera imagen principal</label>
        <input ref={input} id="first-product-image" type="file" accept={imageTypes.join(",")} disabled={disabled || pending || phase === "check"}
          aria-describedby="first-product-image-help" onChange={event => { setFile(event.target.files[0] ?? null); setNotice(null); }} />
        <p id="first-product-image-help">JPEG, PNG o WebP. Máximo 4 MiB. Se incorporará como primera imagen principal del borrador guardado.</p>
      </div>
      <button type="submit" className={shared.button} disabled={disabled || pending || phase === "check" || !file}>Incorporar imagen principal</button>
    </form>}
    {pending && <p role="status">{phase === "checking" ? "Consultando el estado del producto…" : "Incorporando imagen principal…"}</p>}
    {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    {phase === "check" && <button type="button" className={shared.secondary} disabled={disabled || pending} onClick={() => execute(true)}>Consultar estado de las imágenes</button>}
  </div>;
}
