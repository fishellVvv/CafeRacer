import AccountDialog from "../../account/AccountDialog.jsx";
import workbench from "../../management/workbench.module.css";
import toolbar from "../../management/ActivityFilters.module.css";
import admin from "../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { categories, formatPrice } from "../../merchandise/merchandise.js";
import { detailOptions, fields, key, labels, listOptions, validPrice, writeProduct } from "./adminMerchandise.js";
import MerchandiseGallery from "./FirstProductImage/FirstProductImage.jsx";
import shared from "../../workspace.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const states = { draft: "Borrador", published: "Publicado", withdrawn: "Retirado" };
const initial = product => Object.fromEntries(fields.map(field => [field, product?.[field] ?? ""]));
export default function AdminMerchandisePage() {
  return <AdminPage title="Administración de merchandising">{(actor, onAccessError) => <Panel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}
function Panel({ actor, onAccessError }) {
  const notify = useNotification();
  const client = useQueryClient(), [filter, setFilter] = useState(""), [selected, setSelected] = useState(null), [editing, setEditing] = useState(false),
    [draft, setDraft] = useState(initial(null)), [baseline, setBaseline] = useState(initial(null)), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false),
    [checked, setChecked] = useState(false), [message, setMessage] = useState(""), [errors, setErrors] = useState({}), [confirm, setConfirm] = useState(null),
    [imageLocked, setImageLocked] = useState(false);
  const lock = useRef(false), request = useRef(null), stay = useRef(null), opener = useRef(null), publicationOpener = useRef(null), listHeading = useRef(null), navigationOpener = useRef(null);
  const dirty = editing && fields.some(field => draft[field] !== baseline[field]);
  const busy = pending || uncertain || imageLocked;
  const list = useQuery(listOptions(actor.id, filter)), detail = useQuery(detailOptions(actor.id, selected && selected !== "new" ? selected : null));
  const denied = useParkingAccess(list.error || detail.error, onAccessError), blocker = useBlocker(dirty || busy);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => { if (!dirty && !busy) return; const warn = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty, busy]);
  useEffect(() => () => request.current?.abort(), []);
  function close() {
    switchTo(null);
  }
  function switchTo(id, event) {
    if (busy || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?"))) return;
    if (event) opener.current = event.currentTarget;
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
      await invalidate(); if (current()) notify?.({ type: "success", message: action === "publish" ? "Producto publicado." : action === "withdraw" ? "Producto retirado." : "Producto guardado." });
    } catch (error) {
      if (!current()) return; if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setConfirm(null); setErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain)); setChecked(false);
      if (!error.uncertain && ![404, 409, 422].includes(error.status)) { notify?.({ type: "error", message: "No se ha podido completar la operación." }); return; }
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

    <section className={workbench.panel} aria-labelledby="admin-products"><h2 id="admin-products" ref={listHeading} tabIndex={-1} className={workbench.subtitle}>Productos</h2>
      <div className={admin.filters}>
      <div className={shared.field}><label htmlFor="product-filter">Estado</label><select id="product-filter" value={filter} disabled={busy} onChange={event => setFilter(event.target.value)}>
        <option value="">Todos</option>{Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        <button type="button" className={workbench.button + " " + toolbar.create} disabled={busy || denied} onClick={event => switchTo("new", event)}>Crear borrador</button>
      </div>
      {denied ? <p role="status">Actualizando el acceso…</p> : list.isPending ? <p role="status">Cargando productos…</p> : list.isError ? <><p role="alert">No se han podido cargar los productos.</p><button type="button" onClick={() => list.refetch()}>Reintentar</button></> :
        !list.data.length ? <p>No hay productos para este estado.</p> : <ul className={admin.list}>{list.data.map(product => <li key={product.id}>
          <button type="button" className={admin.row} disabled={busy} onClick={event => switchTo(product.id, event)} aria-label={"Ver producto " + (product.name ?? product.id)}>
            <strong>{product.name ?? "Producto sin nombre"}</strong>
            <span>{product.category ? categories[product.category] : "Sin categoría"} · {product.priceEur ? formatPrice(product.priceEur) : "Sin precio"}</span>
            <span>{states[product.publicationStatus]} · {product.id}</span>
          </button>
        </li>)}</ul>}
    </section>
    {selected && !denied && <AccountDialog eyebrow="Administración general" title={selected === "new" ? "Crear borrador" : editing ? "Editar producto" : detail.data?.name ?? "Detalle del producto"}
      titleId="admin-product-dialog" opener={opener} fallbackFocus={listHeading} pending={busy || Boolean(confirm)} onClose={close} wide>
      <div className={admin.content}>
    {message && <p role={uncertain || message.startsWith("No se") || message.startsWith("Revisa") || message.startsWith("El estado") || message.startsWith("El producto ya") ? "alert" : "status"}>{message}</p>}
    {selected && selected !== "new" && (detail.isPending ? <p role="status">Cargando detalle…</p> : detail.isError && !detail.data ? <section className={shared.panel}><p role="alert">{detail.error.status === 404 ? "El producto no está disponible." : "No se ha podido cargar el detalle."}</p><button type="button" onClick={() => detail.refetch()}>Reintentar detalle</button></section> : <section className={admin.content} hidden={editing}><p>{states[detail.data.publicationStatus]} · Identificador {detail.data.id}</p>
      <dl className={admin.fields}>
        {fields.map(field => <div key={field}><dt>{labels[field]}</dt><dd>{detail.data[field] ?? "No indicado"}</dd></div>)}
      </dl>
      <MerchandiseGallery key={detail.data.id} product={detail.data} actor={actor} disabled={editing || Boolean(confirm) || pending || uncertain}
        onLockChange={setImageLocked} onAccessError={onAccessError} />
      {!editing && <button type="button" className={shared.secondary} disabled={busy} onClick={edit}>Editar producto</button>}
      {!editing && !uncertain && <button type="button" hidden={Boolean(confirm)} className={shared.secondary} disabled={busy || (detail.data.publicationStatus !== "published" && !detail.data.primaryImageFileId)} onClick={event => { publicationOpener.current = event.currentTarget; setConfirm(detail.data.publicationStatus === "published" ? "withdraw" : "publish"); }}>{detail.data.publicationStatus === "published" ? "Retirar producto" : "Publicar producto"}</button>}
      {confirm && <AccountDialog eyebrow="Administración general" title={confirm === "publish" ? "Confirmar publicación" : "Confirmar retirada"}
        titleId="product-confirm" opener={publicationOpener} pending={pending} onClose={() => setConfirm(null)}>
        <div className={admin.content}>
          <p>{confirm === "publish" ? "El producto aparecerá en el catálogo si cumple los requisitos." : "El producto dejará de aparecer públicamente; se conservan sus datos e imágenes."}</p>
          <div className={admin.actions}>
            <button type="button" className={workbench.secondary} disabled={pending} onClick={() => setConfirm(null)}>Volver</button>
            <button type="button" className={workbench.button} disabled={pending} onClick={() => execute(confirm)}>{pending ? "Procesando…" : confirm === "publish" ? "Confirmar publicación" : "Confirmar retirada"}</button>
          </div>
        </div>
      </AccountDialog>}
    </section>)}
    {editing && <section>
      {detail.data?.publicationStatus === "published" && <p>El producto publicado debe conservar nombre, descripción, categoría y precio válidos.</p>}
      <form className={admin.fields} onSubmit={event => { event.preventDefault(); execute(); }}>
        {fields.map(field => <div className={field === "description" ? shared.field + " " + admin.full : shared.field} key={field}><label htmlFor={`product-${field}`}>{labels[field]}</label>{field === "category" ? <select id={`product-${field}`} value={draft[field]} disabled={pending || uncertain} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `product-${field}-error` : undefined} onChange={event => setDraft({ ...draft, [field]: event.target.value })}><option value="">Sin categoría</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> :
          field === "description" ? <textarea id="product-description" rows={3} value={draft[field]} disabled={pending || uncertain} aria-invalid={Boolean(errors[field])}
            aria-describedby={errors[field] ? "product-description-error" : undefined} onChange={event => setDraft({ ...draft, [field]: event.target.value })} /> :
          <input id={`product-${field}`} type="text" inputMode={field === "priceEur" ? "decimal" : undefined} value={draft[field]} disabled={pending || uncertain} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `product-${field}-error` : undefined} onChange={event => setDraft({ ...draft, [field]: event.target.value })} />}{errors[field] && <p id={`product-${field}-error`} className={shared.fieldError}>{errors[field]}</p>}</div>)}
        <div className={admin.actions + " " + admin.full}>
        <button type="submit" className={workbench.button} disabled={pending || uncertain}>{pending ? "Guardando…" : "Guardar producto"}</button>
        <button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) { setEditing(false); if (selected === "new") setSelected(null); } }}>Cancelar edición</button></div></form></section>}
    {uncertain && <section className={shared.confirmation}><button type="button" disabled={pending} onClick={recover}>Consultar estado persistido</button>
      {checked && <><p>{selected === "new" ? "Revisa el listado para comprobar si el borrador se creó." : `Estado persistido: ${states[detail.data.publicationStatus]}. Nombre: ${detail.data.name ?? "Sin nombre"}. Precio: ${detail.data.priceEur ?? "Sin precio"}.`}</p>
        {editing && selected !== "new" && <button type="button" onClick={() => { setBaseline(initial(detail.data)); setUncertain(false); setChecked(false); setMessage("Borrador conservado; revisa los cambios antes de guardar."); }}>Conservar borrador</button>}
        <button type="button" onClick={() => { setEditing(false); setUncertain(false); setChecked(false); if (selected === "new") setSelected(null); setMessage("Estado consultado."); }}>{editing ? "Descartar borrador y continuar" : "Continuar"}</button></>}</section>}
      </div>
    </AccountDialog>}
    {blocker.state === "blocked" && <AccountDialog eyebrow="Administración general" title="Confirmar navegación" titleId="merch-navigation-dialog"
      opener={navigationOpener} onClose={() => blocker.reset()}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="merch-unsaved" className={admin.content}>
      <h2 id="merch-unsaved">Cambios pendientes</h2><p>¿Quieres continuar editando o descartar y salir?</p>
      <button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Seguir editando</button>
      <button type="button" className={shared.button} disabled={busy} onClick={() => blocker.proceed()}>Descartar y salir</button></section></AccountDialog>}
  </div>;
}
