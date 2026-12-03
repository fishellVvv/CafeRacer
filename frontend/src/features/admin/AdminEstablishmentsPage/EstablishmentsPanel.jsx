import AccountDialog from "../../account/AccountDialog.jsx";
import workbench from "../../management/workbench.module.css";
import toolbar from "../../management/ActivityFilters.module.css";
import { formatOpeningHours, validOpeningHours } from "../../management/OpeningHoursEditor/openingHours.js";
import hoursStyles from "../../management/OpeningHoursEditor/OpeningHoursEditor.module.css";
import admin from "../adminWorkbench.module.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { adminEstablishmentsKey, adminEstablishmentsOptions } from "../../establishments/administration.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { createEstablishment, detailOptions, serviceTypesOptions } from "./establishments.js";
import { StructuralEditor, ServiceEditor } from "./EditForms.jsx";
import StatusChange from "./StatusChange.jsx";
import shared from "../../workspace.module.css";
import styles from "./EstablishmentsPanel.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

export default function EstablishmentsPanel({ actor, onAccessError }) {
  const notify = useNotification();
  const client = useQueryClient(), [selected, setSelected] = useState(null), [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState(null), [locked, setLocked] = useState(false);
  const [search, setSearch] = useState(""), [filter, setFilter] = useState("");
  const opener = useRef(null), listHeading = useRef(null);
  const query = useQuery(adminEstablishmentsOptions(actor.id));
  const denied = useParkingAccess(query.error, onAccessError);
  async function saved(result) {
    setCreating(false); setSelected(result.id); notify?.({ type: "success", message: "Establecimiento creado correctamente." });
    await client.invalidateQueries({ queryKey: adminEstablishmentsKey(actor.id), exact: true });
  }
  async function inspect() {
    setCreating(false); setSelected(null);
    setNotice("Consulta el listado y los detalles para comprobar el resultado. El envío anterior no se repetirá automáticamente.");
    await client.invalidateQueries({ queryKey: adminEstablishmentsKey(actor.id), exact: true });
  }
  return <div className={styles.stack}>
    {notice && <p role="status" className={shared.success}>{notice}</p>}
    <div className={admin.content}>
      <section className={workbench.panel} aria-labelledby="establishments-list-title" aria-busy={query.isFetching}>
        <div className={admin.filters}><span className={styles.srOnly} ref={listHeading} tabIndex={-1} id="establishments-list-title">Establecimientos</span>
          <div className={shared.field}><label htmlFor="establishment-search">Buscar por nombre</label><input id="establishment-search" type="search" value={search} onChange={event => setSearch(event.target.value)} /></div>
          <div className={shared.field}><label htmlFor="establishment-filter">Estado</label><select id="establishment-filter" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select></div>
          {query.isSuccess && !denied && <button type="button" className={workbench.button + " " + toolbar.create} disabled={locked} onClick={event => {
            opener.current = event.currentTarget; setCreating(true); setSelected(null); setNotice(null);
          }}>Crear establecimiento</button>}
        </div>
        {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending || query.isFetching ? <p role="status">Cargando establecimientos…</p>
          : query.isError ? <><p role="alert" className={shared.error}>No se ha podido consultar el listado.</p>
            <button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar listado</button></>
            : !query.data.items.some(item => item.tradeName.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es")) && (!filter || item.active === (filter === "active"))) ? <p className={styles.note}>No hay establecimientos para estos filtros.</p> : <ul className={admin.list + " " + styles.list}>
              {query.data.items.filter(item => item.tradeName.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es")) && (!filter || item.active === (filter === "active"))).map(item => <li key={item.id}>
                <button type="button" className={admin.row + " " + styles.row} disabled={locked} aria-label={"Ver establecimiento " + item.tradeName}
                  onClick={event => { opener.current = event.currentTarget; setSelected(item.id); setNotice(null); }}>
                  <strong>{item.tradeName}</strong><span>{item.address}</span><span className={item.active ? styles.active : styles.inactive}>{item.active ? "Activo" : "Inactivo"}</span>
                </button>
              </li>)}
            </ul>}
      </section>
      {creating && <CreationForm actor={actor} onAccessError={onAccessError} onSaved={saved} onInspect={inspect} onLockChange={setLocked}
        opener={opener} fallbackFocus={listHeading} onCancel={() => setCreating(false)} />}
      {selected && <EstablishmentDetail key={selected} actor={actor} id={selected} onAccessError={onAccessError}
        opener={opener} fallbackFocus={listHeading} onClose={() => setSelected(null)} onLockChange={setLocked} />}
    </div>
  </div>;
}

function EstablishmentDetail({ actor, id, onAccessError, onLockChange, opener, fallbackFocus, onClose }) {
  const notify = useNotification();
  const query = useQuery(detailOptions(actor.id, id)), denied = useParkingAccess(query.error, onAccessError);
  const [form, setForm] = useState(null);
  const formOpener = useRef(null);
  function openForm(event, value) { formOpener.current = event.currentTarget; setForm(value); }
  const [statusRevision, setStatusRevision] = useState(0);
  const [editingLocked, setEditingLocked] = useState(false);
  const lock = useCallback(value => { setEditingLocked(value); onLockChange(value); }, [onLockChange]);
  const labels = { address: "Dirección", description: "Descripción", latitude: "Latitud", longitude: "Longitud", openingHours: "Horarios",
    contactPhone: "Teléfono", contactEmail: "Correo electrónico", operationalNotices: "Avisos" };
  return <AccountDialog eyebrow="Administración general" title={query.data?.tradeName ?? "Detalle del establecimiento"} titleId="establishment-detail-title"
    opener={opener} fallbackFocus={fallbackFocus} pending={editingLocked || Boolean(form)} onClose={onClose} wide>
    <div className={admin.content} aria-busy={query.isFetching}>
    {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending ? <p role="status">Cargando detalle…</p>
      : query.isError && !query.data ? <><p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se ha podido consultar el detalle."}</p>
        <button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></>
        : <><p className={styles.meta}>Identificador: {query.data.id} · <span className={query.data.active ? styles.active : styles.inactive}>{query.data.active ? "Activo" : "Inactivo"}</span></p>
          <dl className={styles.details}>{Object.entries(labels).filter(([field]) => field !== "operationalNotices" || query.data[field]).map(([field, label]) => <div className={["address", "description", "openingHours", "operationalNotices"].includes(field) ? styles.full : undefined} key={field}><dt>{label}</dt><dd>{query.data[field] ?? "No informado"}</dd></div>)}</dl>
          <div className={styles.sectionHeading}><h3>Servicios</h3><button type="button" className={workbench.secondary} disabled={editingLocked} onClick={event => openForm(event, { kind: "service" })}>Añadir servicio</button></div>{query.data.services.length === 0 ? <p>No hay servicios configurados.</p> : <ul className={admin.list + " " + styles.list}>
            {query.data.services.map(item => <li key={item.id}>
              <button type="button" className={`${admin.row} ${styles.serviceInfo}`} disabled={editingLocked}
                aria-label={"Editar servicio " + (item.name ?? item.type.name) + " · " + item.id}
                onClick={event => openForm(event, { kind: "service", item })}>
                <strong>{item.name ?? item.type.name}</strong>
                <span>{item.type.name}</span>
                <span>{item.available ? "Disponible" : "No disponible"}</span>
              </button>
            </li>)}
          </ul>}
          <div className={styles.footer}>
          {!form && <StatusChange key={statusRevision} actor={actor} item={query.data} onAccessError={onAccessError} onLockChange={lock}
            onSaved={active => notify?.({ type: "success", message: active ? "Establecimiento reactivado." : "Establecimiento desactivado." })}
            onInspect={async () => { const result = await query.refetch(); if (result.isSuccess) setStatusRevision(value => value + 1); return result.isSuccess; }} />}
            <div className={admin.actions}><Link to={"/gestion/establecimientos/" + id + "/informacion"} className={workbench.secondary}>Gestión operativa</Link><button type="button" className={workbench.secondary} disabled={editingLocked} onClick={event => openForm(event, { kind: "establishment" })}>Editar datos</button></div>
          </div>
          {form?.kind === "establishment" && <StructuralEditor actor={actor} item={query.data} opener={formOpener} onAccessError={onAccessError} onLockChange={lock}
            onCancel={() => setForm(null)} onSaved={() => { setForm(null); notify?.({ type: "success", message: "Datos estructurales actualizados." }); }} onInspect={() => { setForm(null); void query.refetch(); }} />}
          {form?.kind === "service" && <ServiceEditor key={form.item?.id ?? "new"} actor={actor} establishmentId={id} item={form.item} opener={formOpener} onAccessError={onAccessError} onLockChange={lock}
            onCancel={() => setForm(null)} onSaved={() => { setForm(null); notify?.({ type: "success", message: "Servicio guardado." }); }} onInspect={() => { setForm(null); void query.refetch(); }} />}</>}
    </div>
  </AccountDialog>;
}

const labels = { tradeName: "Nombre comercial", address: "Dirección", description: "Descripción", latitude: "Latitud", longitude: "Longitud",
  openingHours: "Horarios", contactPhone: "Teléfono", contactEmail: "Correo electrónico", operationalNotices: "Avisos operativos" };
const blank = () => Object.fromEntries(Object.keys(labels).map(field => [field, ""]));
const emptyService = () => ({ typeId: "", name: "", description: "", available: "" });
const days = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

function DraftDialog({ kind, initial, types, opener, onClose, onAccept }) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const hour = kind === "hours";
  function accept() {
    if (hour ? !validOpeningHours([draft]) : !types.some(type => type.id === draft.typeId) || !["true", "false"].includes(draft.available)) {
      setError(hour ? "Selecciona al menos un día o vísperas e indica la apertura y el cierre." : "Selecciona un tipo y una disponibilidad válidos.");
      return;
    }
    onAccept(draft);
  }
  return <AccountDialog eyebrow="Administración general" title={hour ? "Horario" : "Servicio"} titleId="establishment-draft-title" opener={opener} onClose={onClose} wide>
    <div className={admin.content}>
      {error && <p role="alert" className={shared.error}>{error}</p>}
      {hour ? <>
        <div className={hoursStyles.days} role="group" aria-label="Días del horario">
          {days.map((day, index) => <button key={day} type="button" className={`${workbench.secondary} ${hoursStyles.day}`} aria-label={day} aria-pressed={draft.days.includes(index)}
            onClick={() => setDraft(old => ({ ...old, days: old.days.includes(index) ? old.days.filter(value => value !== index) : [...old.days, index] }))}>{["L", "M", "X", "J", "V", "S", "D"][index]}</button>)}
        </div>
        <div className={styles.formFields}>
          <div className={shared.field}><label htmlFor="draft-hour-start">Apertura</label><input id="draft-hour-start" type="time" value={draft.start} onChange={event => setDraft(old => ({ ...old, start: event.target.value }))} /></div>
          <div className={shared.field}><label htmlFor="draft-hour-end">Cierre</label><input id="draft-hour-end" type="time" value={draft.end} onChange={event => setDraft(old => ({ ...old, end: event.target.value }))} /></div>
        </div>
        <label className={hoursStyles.eve}><input type="checkbox" checked={draft.eve} onChange={event => setDraft(old => ({ ...old, eve: event.target.checked }))} /> Vísperas de festivo</label>
      </> : <div className={styles.formFields}>
        <div className={shared.field}><label htmlFor="draft-service-type">Tipo de servicio *</label><select id="draft-service-type" value={draft.typeId} onChange={event => setDraft(old => ({ ...old, typeId: event.target.value }))}><option value="">Selecciona un tipo</option>{types.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select></div>
        <div className={shared.field}><label htmlFor="draft-service-available">Disponibilidad *</label><select id="draft-service-available" value={draft.available} onChange={event => setDraft(old => ({ ...old, available: event.target.value }))}><option value="">Selecciona disponibilidad</option><option value="true">Disponible</option><option value="false">No disponible</option></select></div>
        <div className={`${shared.field} ${styles.full}`}><label htmlFor="draft-service-name">Nombre del servicio</label><input id="draft-service-name" value={draft.name} onChange={event => setDraft(old => ({ ...old, name: event.target.value }))} /></div>
        <div className={`${shared.field} ${styles.full}`}><label htmlFor="draft-service-description">Descripción del servicio</label><textarea id="draft-service-description" rows={2} value={draft.description} onChange={event => setDraft(old => ({ ...old, description: event.target.value }))} /></div>
      </div>}
      <div className={admin.actions}><button type="button" className={workbench.button} onClick={accept}>Guardar</button></div>
    </div>
  </AccountDialog>;
}

function DraftActions({ label, onEdit, onRemove }) {
  return <div className={styles.draftActions}>
    <button type="button" className={workbench.secondary} aria-label={`Editar ${label}`} onClick={onEdit}>Editar</button>
    <button type="button" className={`${workbench.secondary} ${hoursStyles.delete}`} aria-label={`Eliminar ${label}`} onClick={onRemove}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 4h4m-8 3 1 13h10l1-13M10 11v5m4-5v5" /></svg>
    </button>
  </div>;
}

function CreationForm({ actor, onAccessError, onSaved, onInspect, onLockChange, onCancel, opener, fallbackFocus }) {
  const client = useQueryClient(), types = useQuery(serviceTypesOptions(actor.id)), denied = useParkingAccess(types.error, onAccessError);
  const [values, setValues] = useState(blank), [active, setActive] = useState(""), [services, setServices] = useState([]);
  const [message, setMessage] = useState(null), [uncertain, setUncertain] = useState(false), [pending, setPending] = useState(false);
  const [hours, setHours] = useState([]), [editor, setEditor] = useState(null);
  const request = useRef(null), busy = useRef(false), editorOpener = useRef(null);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  function openEditor(event, kind, index = null) {
    editorOpener.current = event.currentTarget;
    const item = index === null ? kind === "hours" ? { days: [], eve: false, start: "", end: "" } : emptyService() : (kind === "hours" ? hours : services)[index];
    setEditor({ kind, index, item: { ...item } });
  }
  function acceptEditor(item) {
    const update = editor.kind === "hours" ? setHours : setServices;
    update(old => editor.index === null ? [...old, item] : old.map((value, index) => index === editor.index ? item : value));
    setEditor(null);
  }
  async function submit(event) {
    event.preventDefault(); if (busy.current || uncertain) return;
    const coords = [values.latitude.trim(), values.longitude.trim()];
    const number = text => /^-?(?:\d+(?:\.\d*)?|\.\d+)$/u.test(text) && Number.isFinite(Number(text));
    if (!values.tradeName.trim() || !values.address.trim() || !["true", "false"].includes(active)) {
      setMessage("Indica nombre, dirección y estado del establecimiento."); return;
    }
    if (coords.some(Boolean) && (!coords.every(number) || Math.abs(Number(coords[0])) > 90 || Math.abs(Number(coords[1])) > 180) ||
      (active === "true" && !coords.every(Boolean))) {
      setMessage("Indica ambas coordenadas válidas; son obligatorias para un establecimiento activo."); return;
    }
    if (services.some(item => !types.data?.some(type => type.id === item.typeId) || !["true", "false"].includes(item.available))) {
      setMessage("Selecciona el tipo y la disponibilidad de cada servicio."); return;
    }
    const data = { tradeName: values.tradeName, address: values.address, active: active === "true" };
    for (const field of ["description", "contactPhone", "contactEmail", "operationalNotices"]) if (values[field].trim()) data[field] = values[field];
    if (hours.length) data.openingHours = formatOpeningHours(hours);
    if (coords.every(Boolean)) { data.latitude = Number(coords[0]); data.longitude = Number(coords[1]); }
    if (services.length) data.services = services.map(item => ({ typeId: item.typeId, available: item.available === "true",
      ...(item.name.trim() ? { name: item.name } : {}), ...(item.description.trim() ? { description: item.description } : {}) }));
    busy.current = true; setPending(true); onLockChange(true); setMessage(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const result = await createEstablishment(data, { csrfToken, signal: controller.signal });
      if (current()) await onSaved(result);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain));
      setMessage(error.uncertain ? "No se ha podido confirmar la creación. Consulta el listado antes de decidir si vuelves a intentarlo."
        : error.status === 422 ? "El servidor ha rechazado los datos. Revisa los campos y tipos de servicio."
          : "No se ha podido crear el establecimiento. Comprueba la conexión e inténtalo de nuevo.");
    } finally { busy.current = false; if (!controller.signal.aborted) { setPending(false); onLockChange(false); } }
  }
  function close() {
    if (busy.current || uncertain) return;
    if ((active || services.length || hours.length || Object.values(values).some(Boolean)) && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    onCancel();
  }
  return <AccountDialog eyebrow="Administración general" title="Crear establecimiento" titleId="create-establishment-title"
    wide opener={opener} fallbackFocus={fallbackFocus} pending={pending || uncertain || Boolean(editor)} onClose={close}>
    <div className={admin.content}>
    {denied ? <p role="status">Actualizando el acceso…</p> : <>
      {message && <p role="alert" className={shared.error}>{message}</p>}
      {uncertain && <button type="button" className={shared.secondary} onClick={onInspect}>Consultar listado</button>}
      <form className={styles.creationForm} onSubmit={submit} noValidate>
        <fieldset className={styles.formFields} disabled={pending || uncertain}>
          {Object.entries(labels).filter(([field]) => field !== "openingHours").map(([field, label]) => <div className={shared.field + " " + (["tradeName", "address", "description", "operationalNotices"].includes(field) ? styles.full : "")} key={field}>
            <label htmlFor={`new-${field}`}>{label}{["tradeName", "address"].includes(field) ? " *" : ""}</label>
            {["description", "operationalNotices"].includes(field) ? <textarea id={`new-${field}`} rows={2} value={values[field]} onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} /> :
              <input id={`new-${field}`} value={values[field]} inputMode={["latitude", "longitude"].includes(field) ? "decimal" : undefined}
                onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} />}
          </div>)}
        </fieldset>
        <div className={styles.sectionHeading}><h3>Horarios</h3><button type="button" className={workbench.secondary} disabled={pending || uncertain} onClick={event => openEditor(event, "hours")}>Añadir horario</button></div>
        {hours.length > 0 && <ul className={`${admin.list} ${styles.list}`}>{hours.map((item, index) => <li className={styles.draftRow} key={index}>
          <div className={styles.draftInfo}><span>{days.map((day, i) => <span key={day} className={item.days.includes(i) ? styles.activeDay : styles.inactiveDay} aria-label={`${day} ${item.days.includes(i) ? "incluido" : "no incluido"}`}>{["L", "M", "X", "J", "V", "S", "D"][i]} </span>)}{item.eve && " · Vísperas de festivo"}</span><span>{item.start} – {item.end}</span></div>
          <DraftActions label={`horario ${index + 1}`} onEdit={event => openEditor(event, "hours", index)} onRemove={() => setHours(old => old.filter((_, i) => i !== index))} />
        </li>)}</ul>}
        <div className={styles.sectionHeading}><h3>Servicios iniciales</h3><button type="button" className={workbench.secondary} disabled={pending || uncertain || !types.isSuccess || !types.data.length} onClick={event => openEditor(event, "service")}>Añadir servicio</button></div>
        {types.isPending || types.isFetching ? <p role="status">Cargando tipos de servicio…</p> : types.isError ? <><p role="alert">No se han podido cargar los tipos.</p>
          <button type="button" className={shared.secondary} onClick={() => types.refetch()}>Reintentar tipos</button></> : <>
          {services.length > 0 && <ul className={`${admin.list} ${styles.list}`}>{services.map((item, index) => <li className={styles.draftRow} key={index}>
            <div className={`${styles.draftInfo} ${styles.serviceInfo}`}><strong>{item.name || types.data.find(type => type.id === item.typeId)?.name}</strong><span>{types.data.find(type => type.id === item.typeId)?.name}</span><span>{item.available === "true" ? "Disponible" : "No disponible"}</span></div>
            <DraftActions label={`servicio ${index + 1}`} onEdit={event => openEditor(event, "service", index)} onRemove={() => setServices(old => old.filter((_, i) => i !== index))} />
          </li>)}</ul>}
        </>}
        <div className={shared.field}><label htmlFor="new-active">Estado *</label><select id="new-active" value={active} disabled={pending || uncertain} onChange={event => setActive(event.target.value)}>
          <option value="">Selecciona un estado</option><option value="true">Activo</option><option value="false">Inactivo</option></select></div>
        <div className={admin.actions}>
          <button type="submit" className={shared.button} disabled={pending || uncertain || (services.length > 0 && !types.isSuccess)}>{pending ? "Creando…" : "Crear establecimiento"}</button>
        </div>
      </form>
    </>}
    {editor && <DraftDialog kind={editor.kind} initial={editor.item} types={types.data ?? []} opener={editorOpener} onClose={() => setEditor(null)} onAccept={acceptEditor} />}
    </div>
  </AccountDialog>;
}
