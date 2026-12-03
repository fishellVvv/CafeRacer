import AccountDialog from "../../account/AccountDialog.jsx";
import admin from "../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { adminEstablishmentsKey } from "../../establishments/administration.js";
import { operationalKey } from "../../management/operational.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { adminDetailKey, editEstablishment, saveStructuralService, serviceTypesOptions } from "./establishments.js";
import shared from "../../workspace.module.css";

function useSave({ actor, establishmentId, onAccessError, onLockChange, onSaved }) {
  const client = useQueryClient(), [pending, setPending] = useState(false), [message, setMessage] = useState(null), [uncertain, setUncertain] = useState(false);
  const request = useRef(null), busy = useRef(false);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  async function save(action) {
    if (busy.current || uncertain) return;
    busy.current = true; setPending(true); onLockChange(true); setMessage(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      await action({ csrfToken, signal: controller.signal });
      if (!current()) return;
      onSaved();
      void client.invalidateQueries({ queryKey: adminDetailKey(actor.id, establishmentId), exact: true });
      void client.invalidateQueries({ queryKey: adminEstablishmentsKey(actor.id), exact: true });
      void client.invalidateQueries({ queryKey: ["establishments", "detail", establishmentId] });
      void client.invalidateQueries({ queryKey: operationalKey(actor.id, establishmentId), exact: true });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain));
      setMessage(error.uncertain ? "No se ha podido confirmar el guardado. Consulta el estado actual antes de decidir otra operación. No se repetirá el envío."
        : error.status === 404 ? "El establecimiento o servicio ya no existe. Consulta el estado actual."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revisa los campos y el tipo de servicio."
            : "No se ha podido guardar. Comprueba la conexión e inténtalo de nuevo.");
    } finally { busy.current = false; if (!controller.signal.aborted) { setPending(false); onLockChange(false); } }
  }
  return { save, pending, message, setMessage, uncertain };
}

const structureLabels = { tradeName: "Nombre comercial", address: "Dirección", description: "Descripción general", latitude: "Latitud", longitude: "Longitud" };
export function StructuralEditor({ actor, item, onAccessError, onLockChange, onSaved, onCancel, onInspect, opener }) {
  const [values, setValues] = useState(() => Object.fromEntries(Object.keys(structureLabels).map(field => [field, item[field] === null ? "" : String(item[field])])));
  const action = useSave({ actor, establishmentId: item.id, onAccessError, onLockChange, onSaved });
  function submit(event) {
    event.preventDefault();
    if (!values.tradeName.trim() || !values.address.trim()) { action.setMessage("El nombre y la dirección son obligatorios."); return; }
    const coords = [values.latitude.trim(), values.longitude.trim()];
    const numeric = value => /^-?(?:\d+(?:\.\d*)?|\.\d+)$/u.test(value) && Number.isFinite(Number(value));
    if ((coords.some(Boolean) && (!coords.every(numeric) || Math.abs(Number(coords[0])) > 90 || Math.abs(Number(coords[1])) > 180)) ||
        (item.active && !coords.every(Boolean))) {
      action.setMessage("Indica ambas coordenadas válidas; son obligatorias para un establecimiento activo."); return;
    }
    const next = { tradeName: values.tradeName, address: values.address, description: values.description.trim() ? values.description : null,
      latitude: coords[0] ? Number(coords[0]) : null, longitude: coords[1] ? Number(coords[1]) : null };
    const changes = Object.fromEntries(Object.entries(next).filter(([field, value]) => item[field] !== value));
    if (!Object.keys(changes).length) { action.setMessage("No hay cambios que guardar."); return; }
    void action.save(options => editEstablishment(item.id, changes, options));
  }
  const dirty = Object.keys(values).some(field => values[field] !== String(item[field] ?? ""));
  function close() { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) onCancel(); }
  return <AccountDialog eyebrow="Administración general" title="Editar datos estructurales" titleId="edit-structure-title"
    opener={opener} pending={action.pending || action.uncertain} onClose={close} wide>
    <div className={admin.content}>
    <EditorFeedback action={action} onInspect={onInspect} />
    <form onSubmit={submit} noValidate><fieldset className={admin.fields} disabled={action.pending || action.uncertain}>
      <legend>Datos de {item.tradeName}</legend>
      {Object.entries(structureLabels).map(([field, label]) => <div key={field} className={shared.field}>
        <label htmlFor={`edit-${field}`}>{label}</label><input id={`edit-${field}`} value={values[field]}
          inputMode={["latitude", "longitude"].includes(field) ? "decimal" : undefined}
          onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} /></div>)}
    </fieldset><EditorActions action={action} onCancel={close} /></form>
    </div>
  </AccountDialog>;
}

export function ServiceEditor({ actor, establishmentId, item, onAccessError, onLockChange, onSaved, onCancel, onInspect, opener }) {
  const [values, setValues] = useState(() => ({ typeId: item?.type.id ?? "", name: item?.name ?? "", description: item?.description ?? "",
    available: item ? String(item.available) : "" }));
  const types = useQuery(serviceTypesOptions(actor.id)), denied = useParkingAccess(types.error, onAccessError);
  const action = useSave({ actor, establishmentId, onAccessError, onLockChange, onSaved });
  function submit(event) {
    event.preventDefault();
    if (!types.data?.some(type => type.id === values.typeId) || !["true", "false"].includes(values.available)) {
      action.setMessage("Selecciona un tipo y una disponibilidad válidos."); return;
    }
    const next = { typeId: values.typeId, name: values.name.trim() ? values.name : null,
      description: values.description.trim() ? values.description : null, available: values.available === "true" };
    const before = item ? { typeId: item.type.id, name: item.name, description: item.description, available: item.available } : null;
    const changes = before ? Object.fromEntries(Object.entries(next).filter(([field, value]) => before[field] !== value)) : next;
    if (!Object.keys(changes).length) { action.setMessage("No hay cambios que guardar."); return; }
    void action.save(options => saveStructuralService(establishmentId, item?.id ?? null, changes, options));
  }
  const dirty = values.typeId !== (item?.type.id ?? "") || values.name !== (item?.name ?? "") ||
    values.description !== (item?.description ?? "") || values.available !== (item ? String(item.available) : "");
  function close() { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) onCancel(); }
  return <AccountDialog eyebrow="Administración general" title={item ? "Editar servicio " + item.id : "Añadir servicio"} titleId="edit-service-title"
    opener={opener} pending={action.pending || action.uncertain} onClose={close} wide>
    <div className={admin.content}>
    {denied ? <p role="status">Actualizando el acceso…</p> : types.isPending || types.isFetching ? <p role="status">Cargando tipos de servicio…</p>
      : types.isError ? <><p role="alert" className={shared.error}>No se han podido cargar los tipos de servicio.</p>
        <button type="button" className={shared.secondary} onClick={() => types.refetch()}>Reintentar tipos</button></>
        : <><EditorFeedback action={action} onInspect={onInspect} />
          <form onSubmit={submit} noValidate><fieldset className={admin.fields} disabled={action.pending || action.uncertain}>
            <legend>Configuración del servicio</legend>
            <div className={shared.field}><label htmlFor="edit-service-type">Tipo de servicio</label>
              <select id="edit-service-type" value={values.typeId} onChange={event => setValues(old => ({ ...old, typeId: event.target.value }))}>
                <option value="">Selecciona un tipo</option>{types.data.map(type => <option value={type.id} key={type.id}>{type.name}</option>)}</select></div>
            {[["name", "Nombre del servicio"], ["description", "Descripción del servicio"]].map(([field, label]) => <div className={shared.field} key={field}>
              <label htmlFor={`edit-service-${field}`}>{label}</label><input id={`edit-service-${field}`} value={values[field]}
                onChange={event => setValues(old => ({ ...old, [field]: event.target.value }))} /></div>)}
            <div className={shared.field}><label htmlFor="edit-service-available">Disponibilidad del servicio</label>
              <select id="edit-service-available" value={values.available} onChange={event => setValues(old => ({ ...old, available: event.target.value }))}>
                <option value="">Selecciona disponibilidad</option><option value="true">Disponible</option><option value="false">No disponible</option></select></div>
          </fieldset><EditorActions action={action} onCancel={close} /></form></>}
    </div>
  </AccountDialog>;
}

function EditorFeedback({ action, onInspect }) {
  return <>{action.message && <p role="alert" className={shared.error}>{action.message}</p>}
    {action.uncertain && <button type="button" className={shared.secondary} onClick={onInspect}>Consultar estado actual</button>}</>;
}
function EditorActions({ action, onCancel }) {
  return <div className={admin.actions}>
    <button type="submit" className={shared.button} disabled={action.pending || action.uncertain}>{action.pending ? "Guardando…" : "Guardar cambios"}</button>
    <button type="button" className={shared.secondary} disabled={action.pending || action.uncertain} onClick={onCancel}>Cancelar edición</button>
  </div>;
}
