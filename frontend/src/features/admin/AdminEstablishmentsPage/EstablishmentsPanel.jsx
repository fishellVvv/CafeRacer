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

export default function EstablishmentsPanel({ actor, onAccessError }) {
  const client = useQueryClient(), [selected, setSelected] = useState(null), [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState(null), [locked, setLocked] = useState(false);
  const query = useQuery(adminEstablishmentsOptions(actor.id));
  const denied = useParkingAccess(query.error, onAccessError);
  async function saved(result) {
    setCreating(false); setSelected(result.id); setNotice("Establecimiento creado correctamente.");
    await client.invalidateQueries({ queryKey: adminEstablishmentsKey(actor.id), exact: true });
  }
  async function inspect() {
    setCreating(false); setSelected(null);
    setNotice("Consulta el listado y los detalles para comprobar el resultado. El envío anterior no se repetirá automáticamente.");
    await client.invalidateQueries({ queryKey: adminEstablishmentsKey(actor.id), exact: true });
  }
  return <div className={styles.stack}>
    {notice && <p role="status" className={shared.success}>{notice}</p>}
    <div className={shared.layout}>
      <section className={shared.panel} aria-labelledby="establishments-list-title" aria-busy={query.isFetching}>
        <h2 className={shared.subtitle} id="establishments-list-title">Establecimientos</h2>
        {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending || query.isFetching ? <p role="status">Cargando establecimientos…</p>
          : query.isError ? <><p role="alert" className={shared.error}>No se ha podido consultar el listado.</p>
            <button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar listado</button></>
            : <>{!creating && <button type="button" className={shared.button} disabled={locked} onClick={() => { setCreating(true); setSelected(null); setNotice(null); }}>Crear establecimiento</button>}
              {query.data.items.length === 0 ? <p className={styles.note}>No hay establecimientos registrados.</p> : <ul className={shared.users}>
                {query.data.items.map(item => <li key={item.id}><div className={shared.userSummary}><h3>{item.tradeName}</h3><p>{item.address}</p>
                  <p>{item.active ? "Activo" : "Inactivo"} · {item.id}</p></div>
                  <button type="button" className={shared.secondary} disabled={locked} aria-pressed={selected === item.id}
                    aria-label={`Ver establecimiento ${item.tradeName}`} onClick={() => { setSelected(item.id); setCreating(false); setNotice(null); }}>Ver detalle</button></li>)}
              </ul>}</>}
      </section>
      {creating ? <CreationForm actor={actor} onAccessError={onAccessError} onSaved={saved} onInspect={inspect} onLockChange={setLocked}
        onCancel={() => setCreating(false)} />
        : selected ? <EstablishmentDetail key={selected} actor={actor} id={selected} onAccessError={onAccessError} onLockChange={setLocked} />
          : <aside className={shared.panel}><h2 className={shared.subtitle}>Detalle del establecimiento</h2><p>Selecciona un establecimiento o crea uno nuevo.</p></aside>}
    </div>
  </div>;
}

function EstablishmentDetail({ actor, id, onAccessError, onLockChange }) {
  const query = useQuery(detailOptions(actor.id, id)), denied = useParkingAccess(query.error, onAccessError);
  const [form, setForm] = useState(null), [notice, setNotice] = useState(null);
  const [statusRevision, setStatusRevision] = useState(0);
  const message = useRef(null);
  useEffect(() => { if (notice && !query.isFetching) message.current?.focus(); }, [notice, query.isFetching]);
  const [editingLocked, setEditingLocked] = useState(false);
  const lock = useCallback(value => { setEditingLocked(value); onLockChange(value); }, [onLockChange]);
  const labels = { address: "Dirección", description: "Descripción", latitude: "Latitud", longitude: "Longitud", openingHours: "Horarios",
    contactPhone: "Teléfono", contactEmail: "Correo electrónico", operationalNotices: "Avisos" };
  return <section className={shared.panel} aria-labelledby="establishment-detail-title" aria-busy={query.isFetching}>
    <h2 className={shared.subtitle} id="establishment-detail-title">Detalle del establecimiento</h2>
    {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending || query.isFetching ? <p role="status">Cargando detalle…</p>
      : query.isError ? <><p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se ha podido consultar el detalle."}</p>
        <button type="button" className={shared.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></>
        : <><h3>{query.data.tradeName}</h3><p>Identificador: {query.data.id} · {query.data.active ? "Activo" : "Inactivo"}</p>
          <dl className={shared.details}>{Object.entries(labels).map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{query.data[field] ?? "No informado"}</dd></div>)}</dl>
          <h3>Servicios</h3>{query.data.services.length === 0 ? <p>No hay servicios configurados.</p> : <ul className={styles.services}>
            {query.data.services.map(item => <li key={item.id}><strong>{item.name ?? "Sin nombre propio"}</strong> · Tipo: {item.type.name} · {item.available ? "Disponible" : "No disponible"}
              {item.description && <p>{item.description}</p>}</li>)}
          </ul>}
          <div className={shared.actions}><Link to={`/gestion/establecimientos/${id}/informacion`}>Editar información operativa</Link>
            <button type="button" className={shared.secondary} disabled={editingLocked} onClick={() => { setForm({ kind: "establishment" }); setNotice(null); }}>Editar datos estructurales</button>
            <button type="button" className={shared.secondary} disabled={editingLocked} onClick={() => { setForm({ kind: "service" }); setNotice(null); }}>Añadir servicio</button>
          </div>
          {query.data.services.map(item => <button key={item.id} type="button" className={shared.secondary} disabled={editingLocked}
            onClick={() => { setForm({ kind: "service", item }); setNotice(null); }}>Editar servicio {item.name ?? item.type.name} · {item.id}</button>)}
          {notice && <p ref={message} tabIndex={-1} role="status" className={shared.success}>{notice}</p>}
          {!form && <StatusChange key={statusRevision} actor={actor} item={query.data} onAccessError={onAccessError} onLockChange={lock}
            onSaved={active => setNotice(active ? "Establecimiento reactivado." : "Establecimiento desactivado.")}
            onInspect={async () => { setNotice(null); const result = await query.refetch(); if (result.isSuccess) setStatusRevision(value => value + 1); }} />}
          {form?.kind === "establishment" && <StructuralEditor actor={actor} item={query.data} onAccessError={onAccessError} onLockChange={lock}
            onCancel={() => setForm(null)} onSaved={() => { setForm(null); setNotice("Datos estructurales actualizados."); }} onInspect={() => { setForm(null); void query.refetch(); }} />}
          {form?.kind === "service" && <ServiceEditor key={form.item?.id ?? "new"} actor={actor} establishmentId={id} item={form.item} onAccessError={onAccessError} onLockChange={lock}
            onCancel={() => setForm(null)} onSaved={() => { setForm(null); setNotice("Servicio guardado."); }} onInspect={() => { setForm(null); void query.refetch(); }} />}</>}
  </section>;
}

const labels = { tradeName: "Nombre comercial", address: "Dirección", description: "Descripción", latitude: "Latitud", longitude: "Longitud",
  openingHours: "Horarios", contactPhone: "Teléfono", contactEmail: "Correo electrónico", operationalNotices: "Avisos operativos" };
const blank = () => Object.fromEntries(Object.keys(labels).map(field => [field, ""]));
const emptyService = () => ({ typeId: "", name: "", description: "", available: "" });

function CreationForm({ actor, onAccessError, onSaved, onInspect, onLockChange, onCancel }) {
  const client = useQueryClient(), types = useQuery(serviceTypesOptions(actor.id)), denied = useParkingAccess(types.error, onAccessError);
  const [values, setValues] = useState(blank), [active, setActive] = useState(""), [services, setServices] = useState([]);
  const [message, setMessage] = useState(null), [uncertain, setUncertain] = useState(false), [pending, setPending] = useState(false);
  const request = useRef(null), busy = useRef(false);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  function editService(index, field, value) { setServices(old => old.map((item, i) => i === index ? { ...item, [field]: value } : item)); }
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
    for (const field of ["description", "openingHours", "contactPhone", "contactEmail", "operationalNotices"]) if (values[field].trim()) data[field] = values[field];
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
  return <section className={shared.panel} aria-labelledby="create-establishment-title">
    <h2 className={shared.subtitle} id="create-establishment-title">Crear establecimiento</h2>
    {denied ? <p role="status">Actualizando el acceso…</p> : <>
      {message && <p role="alert" className={shared.error}>{message}</p>}
      {uncertain && <button type="button" className={shared.secondary} onClick={onInspect}>Consultar listado</button>}
      <form onSubmit={submit} noValidate>
        <fieldset className={shared.fields} disabled={pending || uncertain}>
          <legend>Datos del establecimiento</legend>
          {Object.entries(labels).map(([field, label]) => <div className={shared.field} key={field}>
            <label htmlFor={`new-${field}`}>{label}{["tradeName", "address"].includes(field) ? " *" : ""}</label>
            <input id={`new-${field}`} value={values[field]} inputMode={["latitude", "longitude"].includes(field) ? "decimal" : undefined}
              onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} />
          </div>)}
          <div className={shared.field}><label htmlFor="new-active">Estado *</label><select id="new-active" value={active} onChange={event => setActive(event.target.value)}>
            <option value="">Selecciona un estado</option><option value="true">Activo</option><option value="false">Inactivo</option></select></div>
        </fieldset>
        <h3>Servicios iniciales</h3><p className={styles.note}>Puedes añadir servicios opcionales antes de crear el establecimiento.</p>
        {types.isPending || types.isFetching ? <p role="status">Cargando tipos de servicio…</p> : types.isError ? <><p role="alert">No se han podido cargar los tipos.</p>
          <button type="button" className={shared.secondary} onClick={() => types.refetch()}>Reintentar tipos</button></> : <>
          {services.map((item, index) => <fieldset className={`${shared.fields} ${styles.serviceForm}`} key={index} disabled={pending || uncertain}>
            <legend>Servicio {index + 1}</legend>
            <div className={shared.field}><label htmlFor={`service-type-${index}`}>Tipo de servicio {index + 1} *</label><select id={`service-type-${index}`} value={item.typeId} onChange={event => editService(index, "typeId", event.target.value)}>
              <option value="">Selecciona un tipo</option>{types.data.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select></div>
            {["name", "description"].map(field => <div className={shared.field} key={field}><label htmlFor={`service-${field}-${index}`}>{field === "name" ? "Nombre" : "Descripción"} del servicio {index + 1}</label>
              <input id={`service-${field}-${index}`} value={item[field]} onChange={event => editService(index, field, event.target.value)} /></div>)}
            <div className={shared.field}><label htmlFor={`service-available-${index}`}>Disponibilidad del servicio {index + 1} *</label>
              <select id={`service-available-${index}`} value={item.available} onChange={event => editService(index, "available", event.target.value)}><option value="">Selecciona disponibilidad</option>
                <option value="true">Disponible</option><option value="false">No disponible</option></select></div>
            <button type="button" className={shared.secondary} onClick={() => setServices(old => old.filter((_, i) => i !== index))}>Retirar servicio {index + 1}</button>
          </fieldset>)}
          <button type="button" className={shared.secondary} disabled={pending || uncertain || !types.data.length} onClick={() => setServices(old => [...old, emptyService()])}>Añadir servicio</button>
        </>}
        <div className={`${shared.actions} ${styles.actions}`}>
          <button type="submit" className={shared.button} disabled={pending || uncertain || (services.length > 0 && !types.isSuccess)}>{pending ? "Creando…" : "Crear establecimiento"}</button>
          <button type="button" className={shared.secondary} disabled={pending || uncertain} onClick={onCancel}>Cancelar</button>
        </div>
      </form>
    </>}
  </section>;
}
