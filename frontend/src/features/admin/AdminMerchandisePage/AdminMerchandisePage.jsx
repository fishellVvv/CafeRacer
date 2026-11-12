import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { categories, formatPrice } from "../../merchandise/merchandise.js";
import { detailOptions, fields, key, labels, listOptions, validPrice, writeProduct } from "./adminMerchandise.js";
import FirstProductImage from "./FirstProductImage/FirstProductImage.jsx";
import MerchandiseImage from "../../merchandise/MerchandiseImage/MerchandiseImage.jsx";
import shared from "../../workspace.module.css";

const states = { draft: "Borrador", published: "Publicado", withdrawn: "Retirado" };
const initial = product => Object.fromEntries(fields.map(field => [field, product?.[field] ?? ""]));
export default function AdminMerchandisePage() {
  return <AdminPage title="Administración de merchandising">{(actor, onAccessError) => <Panel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}
function Panel({ actor, onAccessError }) {
  const client = useQueryClient(), [filter, setFilter] = useState(""), [selected, setSelected] = useState(null), [editing, setEditing] = useState(false),
    [draft, setDraft] = useState(initial(null)), [baseline, setBaseline] = useState(initial(null)), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false),
    [checked, setChecked] = useState(false), [message, setMessage] = useState(""), [errors, setErrors] = useState({}), [confirm, setConfirm] = useState(null),
    [imageLocked, setImageLocked] = useState(false);
  const lock = useRef(false), request = useRef(null), stay = useRef(null), cancel = useRef(null);
  const dirty = editing && fields.some(field => draft[field] !== baseline[field]);
  const busy = pending || uncertain || imageLocked;
  const list = useQuery(listOptions(actor.id, filter)), detail = useQuery(detailOptions(actor.id, selected && selected !== "new" ? selected : null));
  const denied = useParkingAccess(list.error || detail.error, onAccessError), blocker = useBlocker(dirty || busy);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (confirm) cancel.current?.focus(); }, [confirm]);
  useEffect(() => { if (!dirty && !busy) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  useEffect(() => () => request.current?.abort(), []);
  function switchTo(id) {
    if (busy || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?"))) return;
    setSelected(id); setEditing(id === "new"); setDraft(initial(null)); setBaseline(initial(null)); setErrors({}); setMessage(""); setChecked(false);
  }
  function edit() { const values = initial(detail.data); setDraft(values); setBaseline(values); setEditing(true); setMessage(""); setErrors({}); }
  async function invalidate() { await Promise.all([client.invalidateQueries({ queryKey: key(actor.id) }), client.invalidateQueries({ queryKey: ["merchandise"] })]); }
  async function execute(action = null) {
    if (lock.current || uncertain || imageLocked) return;
    const values = Object.fromEntries(fields.map(field => [field, draft[field] === "" ? null : draft[field]]));
    const problems = {};
    if (!action) {
      for (const field of fields.filter(field => !["category", "priceEur"].includes(field))) if (values[field] !== null && !values[field].trim()) problems[field] = "Introduce texto o deja el campo vacío.";
      if (values.priceEur !== null && !validPrice(values.priceEur)) problems.priceEur = "Indica un precio positivo con dos decimales.";
      if (detail.data?.publicationStatus === "published") for (const field of ["name", "description", "category", "priceEur"]) if (values[field] === null) problems[field] = "Este dato es obligatorio para un producto publicado.";
      if (Object.keys(problems).length) { setErrors(problems); setMessage("Revisa los campos indicados."); return; }
    }
    const id = selected === "new" ? null : selected;
    const data = id ? Object.fromEntries(fields.filter(field => draft[field] !== baseline[field]).map(field => [field, values[field]])) : Object.fromEntries(fields.filter(field => values[field] !== null).map(field => [field, values[field]]));
    if (!action && id && !Object.keys(data).length) { setMessage("No hay cambios para guardar."); return; }
    lock.current = true; setPending(true); setErrors({}); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrf = await getCsrf({ signal: controller.signal });
      const result = await writeProduct(id, data, action, csrf, controller.signal); if (!current()) return;
      client.setQueryData([...key(actor.id), "detail", result.id], result); setSelected(result.id); setEditing(false); setConfirm(null); setBaseline(initial(result)); setDraft(initial(result));
      await invalidate(); if (current()) setMessage(action === "publish" ? "Producto publicado." : action === "withdraw" ? "Producto retirado." : "Producto guardado.");
    } catch (error) {
      if (!current()) return; if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setConfirm(null); setErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain)); setChecked(false);
      setMessage(error.uncertain ? "No se conoce el resultado. Consulta el estado persistido antes de continuar." : error.status === 409 ? "El estado del producto no permite esta operación." : error.status === 422 ? "Revisa los datos y la imagen principal necesaria para publicar." : error.status === 404 ? "El producto ya no está disponible." : "No se ha podido completar la operación.");
    } finally { lock.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  async function recover() {
    if (lock.current) return; lock.current = true; setPending(true);
    try {
      let success;
      if (selected === "new") {
        try { await client.fetchQuery(listOptions(actor.id, "")); setFilter(""); success = true; } catch { success = false; }
      } else success = (await detail.refetch()).isSuccess;
      if (success) { await client.invalidateQueries({ queryKey: ["merchandise"] }); setChecked(true); setMessage("Estado consultado. Compara los valores persistidos antes de continuar."); }
      else setMessage("No se ha podido consultar el estado persistido. Inténtalo de nuevo.");
    } finally { lock.current = false; setPending(false); }
  }
  return <div>
    {blocker.state === "blocked" && <section role="alertdialog" aria-modal="true" aria-labelledby="merch-unsaved" className={shared.confirmation}>
      <h2 id="merch-unsaved">Cambios pendientes</h2><p>¿Quieres continuar editando o descartar y salir?</p>
      <button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button></section>}
    <section className={shared.panel}><h2 className={shared.subtitle}>Productos</h2>
      <div className={shared.field}><label htmlFor="product-filter">Estado</label><select id="product-filter" value={filter} disabled={busy} onChange={event => setFilter(event.target.value)}>
        <option value="">Todos</option>{Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
      {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending ? <p role="status">Cargando productos…</p> : list.isError ? <><p role="alert">No se han podido cargar los productos.</p><button type="button" onClick={() => list.refetch()}>Reintentar</button></> :
        !list.data.length ? <p>No hay productos para este estado.</p> : <ul className={shared.users}>{list.data.map(product => <li key={product.id}><div className={shared.userSummary}><h3>{product.name ?? "Producto sin nombre"}</h3><p>{states[product.publicationStatus]} · {product.category ? categories[product.category] : "Sin categoría"} · {product.priceEur ? formatPrice(product.priceEur) : "Sin precio"}</p></div>
          <button type="button" className={shared.secondary} disabled={busy} onClick={() => switchTo(product.id)}>Ver producto {product.name ?? product.id}</button></li>)}</ul>}
      <button type="button" className={shared.button} disabled={busy} onClick={() => switchTo("new")}>Crear borrador</button></section>
    {message && <p role={uncertain || message.startsWith("No se") || message.startsWith("Revisa") || message.startsWith("El estado") || message.startsWith("El producto ya") ? "alert" : "status"}>{message}</p>}
    {selected && selected !== "new" && (detail.isPending ? <p role="status">Cargando detalle…</p> : detail.isError && !detail.data ? <section className={shared.panel}><p role="alert">{detail.error.status === 404 ? "El producto no está disponible." : "No se ha podido cargar el detalle."}</p><button type="button" onClick={() => detail.refetch()}>Reintentar detalle</button></section> : <section className={shared.panel}>
      <h2 className={shared.subtitle}>{detail.data.name ?? "Producto sin nombre"}</h2><p>{states[detail.data.publicationStatus]} · Identificador {detail.data.id}</p>
      {fields.map(field => <p key={field}>{labels[field]}: {detail.data[field] ?? "No indicado"}</p>)}
      <h3>Imágenes</h3><p>{detail.data.primaryImageFileId ? `Imagen principal: ${detail.data.primaryImageFileId}` : "Sin imagen principal. La publicación exige una imagen válida."}</p>
      {detail.data.primaryImageFileId && <MerchandiseImage key={`${detail.data.id}:${detail.data.primaryImageFileId}`} productId={detail.data.id}
        fileId={detail.data.primaryImageFileId} alt={`Imagen principal de ${detail.data.name ?? "producto sin nombre"}`} />}
      {detail.data.images.length > 0 && <ul>{detail.data.images.map(image => <li key={image.fileId}>Archivo {image.fileId} · posición {image.sortOrder}{image.isPrimary ? " · principal" : ""}</li>)}</ul>}
      <p>Se permite incorporar la primera imagen principal a un borrador guardado sin imágenes. La reordenación, retirada y sustitución no están disponibles.</p>
      {!editing && !confirm && !uncertain && <FirstProductImage key={detail.data.id} product={detail.data} actor={actor} disabled={pending || detail.isFetching}
        onLockChange={setImageLocked} onAccessError={onAccessError} />}
      {!editing && <button type="button" className={shared.secondary} disabled={busy} onClick={edit}>Editar producto</button>}
      {!editing && !confirm && !uncertain && <button type="button" className={shared.secondary} disabled={busy || (detail.data.publicationStatus !== "published" && !detail.data.primaryImageFileId)} onClick={() => setConfirm(detail.data.publicationStatus === "published" ? "withdraw" : "publish")}>{detail.data.publicationStatus === "published" ? "Retirar producto" : "Publicar producto"}</button>}
      {confirm && <section role="alertdialog" aria-modal="true" aria-labelledby="product-confirm" className={shared.confirmation}><h3 id="product-confirm">{confirm === "publish" ? "Confirmar publicación" : "Confirmar retirada"}</h3><p>{confirm === "publish" ? "El producto aparecerá en el catálogo si cumple los requisitos." : "El producto dejará de aparecer públicamente; se conservan sus datos e imágenes."}</p>
        <button ref={cancel} type="button" disabled={pending} onClick={() => setConfirm(null)}>Volver</button><button type="button" disabled={pending} onClick={() => execute(confirm)}>{pending ? "Procesando…" : confirm === "publish" ? "Confirmar publicación" : "Confirmar retirada"}</button></section>}
    </section>)}
    {editing && <section className={shared.panel}><h2 className={shared.subtitle}>{selected === "new" ? "Crear borrador" : "Editar producto"}</h2>
      {detail.data?.publicationStatus === "published" && <p>El producto publicado debe conservar nombre, descripción, categoría y precio válidos.</p>}
      <form className={shared.fields} onSubmit={event => { event.preventDefault(); execute(); }}>
        {fields.map(field => <div className={shared.field} key={field}><label htmlFor={`product-${field}`}>{labels[field]}</label>{field === "category" ? <select id={`product-${field}`} value={draft[field]} disabled={pending || uncertain} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `product-${field}-error` : undefined} onChange={event => setDraft({ ...draft, [field]: event.target.value })}><option value="">Sin categoría</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> :
          <input id={`product-${field}`} type="text" inputMode={field === "priceEur" ? "decimal" : undefined} value={draft[field]} disabled={pending || uncertain} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `product-${field}-error` : undefined} onChange={event => setDraft({ ...draft, [field]: event.target.value })} />}{errors[field] && <p id={`product-${field}-error`} className={shared.fieldError}>{errors[field]}</p>}</div>)}
        <button type="submit" className={shared.button} disabled={pending || uncertain}>{pending ? "Guardando…" : "Guardar producto"}</button>
        <button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setEditing(false); if (selected === "new") setSelected(null); } }}>Cancelar edición</button></form></section>}
    {uncertain && <section className={shared.confirmation}><button type="button" disabled={pending} onClick={recover}>Consultar estado persistido</button>
      {checked && <><p>{selected === "new" ? "Revisa el listado para comprobar si el borrador se creó." : `Estado persistido: ${states[detail.data.publicationStatus]}. Nombre: ${detail.data.name ?? "Sin nombre"}. Precio: ${detail.data.priceEur ?? "Sin precio"}.`}</p>
        {editing && selected !== "new" && <button type="button" onClick={() => { setBaseline(initial(detail.data)); setUncertain(false); setChecked(false); setMessage("Borrador conservado; revisa los cambios antes de guardar."); }}>Conservar borrador</button>}
        <button type="button" onClick={() => { setEditing(false); setUncertain(false); setChecked(false); if (selected === "new") setSelected(null); setMessage("Estado consultado."); }}>{editing ? "Descartar borrador y continuar" : "Continuar"}</button></>}</section>}
  </div>;
}
