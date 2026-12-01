import workbench from "../../../../management/workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf, isIdentifier } from "../../../../auth/auth.js";
import { sessionKey } from "../../../../auth/session.js";
import { adminEstablishmentsOptions } from "../../../../establishments/administration.js";
import { parkingMessages, saveBlock } from "../../../parking.js";
import { parkingInputTime, madridInstants, offsetLabel } from "../../../dates.js";
import { useParkingAccess } from "../../../useParkingAccess.js";
import shared from "../../../../workspace.module.css";
import styles from "../../../parking.module.css";

export default function BlockForm({ actor, establishmentId, block = null, onAccessError, onSaved, onInspect, onClose, onLockChange }) {
  const client = useQueryClient(), admin = actor.administrativeRole === "general_administrator";
  const [values, setValues] = useState({ startsAt: block ? parkingInputTime(block.startsAt) : "", endsAt: block ? parkingInputTime(block.endsAt) : "",
    capacity: block ? String(block.capacity) : "", creditCost: block ? String(block.creditCost) : "0", establishmentId });
  const [occurrences, setOccurrences] = useState({ startsAt: block?.startsAt ?? "", endsAt: block?.endsAt ?? "" });
  const [errors, setErrors] = useState({}), [feedback, setFeedback] = useState(null), [uncertain, setUncertain] = useState(false);
  const request = useRef(null), busy = useRef(false), form = useRef(null), message = useRef(null);
  const destinations = useQuery({ ...adminEstablishmentsOptions(actor.id), enabled: Boolean(admin && block) });
  const denied = useParkingAccess(destinations.error, onAccessError);
  const mutation = useMutation({ retry: false, meta: { private: true }, gcTime: 0,
    mutationFn: async ({ changes, signal }) => saveBlock(establishmentId, block?.id, changes, { signal, csrfToken: await getCsrf({ signal }) }) });
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => { if (feedback) message.current?.focus(); }, [feedback]);
  function change(name, value) {
    setValues(previous => ({ ...previous, [name]: value })); setErrors(previous => ({ ...previous, [name]: undefined }));
    if (name.endsWith("At")) setOccurrences(previous => ({ ...previous, [name]: "" }));
    setFeedback(null);
  }
  async function submit(event) {
    event.preventDefault(); if (busy.current || uncertain) return;
    const nextErrors = {}, data = {};
    for (const name of ["startsAt", "endsAt"]) {
      const candidates = madridInstants(values[name]);
      const selected = candidates.length === 1 ? candidates[0] : candidates.find(value => value === occurrences[name] ||
        (block && values[name] === parkingInputTime(block[name]) && Date.parse(value) === Date.parse(occurrences[name])));
      if (!selected) nextErrors[name] = candidates.length > 1 ? "Esta hora se repite. Selecciona su desplazamiento UTC."
        : values[name] ? "La fecha u hora no existe en Europe/Madrid. Revisa el cambio de horario." : parkingMessages[name];
      else data[name] = block && values[name] === parkingInputTime(block[name]) && Date.parse(selected) === Date.parse(block[name]) ? block[name] : selected;
    }
    for (const name of ["capacity", "creditCost"]) {
      if (!/^\d+$/u.test(values[name]) || !Number.isInteger(Number(values[name])) || Number(values[name]) > 2147483647 ||
          Number(values[name]) < (name === "capacity" ? 1 : 0)) nextErrors[name] = parkingMessages[name];
      else data[name] = Number(values[name]);
    }
    if (admin && block) {
      if (!isIdentifier(values.establishmentId) || !destinations.data?.items.some(item => item.id === values.establishmentId)) nextErrors.establishmentId = parkingMessages.establishmentId;
      else data.establishmentId = values.establishmentId;
    }
    const changes = Object.fromEntries(Object.entries(data).filter(([name, value]) => !block || block[name] !== value));
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors); setFeedback("Revisa los campos indicados antes de guardar.");
      form.current?.querySelector(`[name="${Object.keys(nextErrors)[0]}"]`)?.focus(); return;
    }
    if (!Object.keys(changes).length) { setFeedback("No hay cambios que guardar."); return; }
    busy.current = true; onLockChange(true); setFeedback(null); setErrors({});
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const result = await mutation.mutateAsync({ changes, signal: controller.signal });
      if (current()) await onSaved(result, source);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setErrors(error.fieldErrors ?? {}); setUncertain(Boolean(error.uncertain));
      setFeedback(error.uncertain ? "No se ha podido confirmar el guardado. Consulta el estado actual antes de decidir una nueva operación. No se repetirá el envío."
        : error.status === 409 ? "No se puede guardar: la franja se solapa, el bloque está cancelado o las reservas confirmadas protegen sus datos. Consulta el estado actual y revisa los cambios."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revisa el horario, la capacidad, el coste y el establecimiento."
            : error.status === 404 ? "El bloque ya no existe en este establecimiento. Consulta el listado actualizado."
              : "No se ha podido preparar el guardado. Revisa la conexión antes de volver a intentarlo.");
    } finally { busy.current = false; if (!controller.signal.aborted) onLockChange(false); }
  }
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  return <section className={workbench.panel} aria-labelledby="parking-form-title" aria-busy={mutation.isPending}>
    <h2 id="parking-form-title" className={workbench.subtitle}>{block ? `Editar bloque ${block.id}` : "Crear bloque de aparcamiento"}</h2>
    <p className={styles.note}>Introduce las fechas y horas de Europe/Madrid. Capacidad y coste se expresan como enteros.</p>
    {block && block.availablePlaces < block.capacity && <p>Hay reservas confirmadas: solo puede cambiarse la capacidad sin bajar de {block.capacity - block.availablePlaces} plazas.</p>}
    {feedback && <p ref={message} tabIndex={-1} role="alert" className={shared.error}>{feedback}</p>}
    <form ref={form} noValidate onSubmit={submit}>
      <fieldset className={shared.fields} disabled={mutation.isPending || uncertain}>
        <legend>Franja y plazas</legend>
        {[['startsAt', 'Inicio'], ['endsAt', 'Fin']].map(([name, label]) => {
          const candidates = madridInstants(values[name]);
          return <div className={shared.field} key={name}>
            <label htmlFor={`parking-${name}`}>{label} (Europe/Madrid)</label>
            <input id={`parking-${name}`} name={name} type="datetime-local" step="any" required value={values[name]}
              aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `parking-${name}-error` : undefined} onChange={event => change(name, event.target.value)} />
            {candidates.length > 1 && <><label htmlFor={`parking-${name}-offset`}>Ocurrencia de {label.toLowerCase()}</label>
              <select id={`parking-${name}-offset`} value={candidates.find(value => value === occurrences[name] ||
                (block && values[name] === parkingInputTime(block[name]) && Date.parse(value) === Date.parse(occurrences[name]))) ?? ""}
                onChange={event => setOccurrences(previous => ({ ...previous, [name]: event.target.value }))}>
                <option value="">Selecciona una ocurrencia</option>{candidates.map((value, index) => <option value={value} key={value}>{index === 0 ? "Primera" : "Segunda"} · {offsetLabel(value)}</option>)}
              </select></>}
            {errors[name] && <p className={shared.fieldError} id={`parking-${name}-error`}>{errors[name]}</p>}
          </div>;
        })}
        {[['capacity', 'Capacidad'], ['creditCost', 'Coste en créditos']].map(([name, label]) => <div className={shared.field} key={name}>
          <label htmlFor={`parking-${name}`}>{label}</label><input id={`parking-${name}`} name={name} inputMode="numeric" required
            value={values[name]} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `parking-${name}-error` : undefined} onChange={event => change(name, event.target.value)} />
          {errors[name] && <p className={shared.fieldError} id={`parking-${name}-error`}>{errors[name]}</p>}</div>)}
        {admin && block && <div className={shared.field}><label htmlFor="parking-destination">Establecimiento de destino</label>
          {destinations.isPending || destinations.isFetching ? <p role="status">Cargando destinos…</p> : destinations.isError ? <>
            <p role="alert">No se han podido cargar los destinos.</p><button type="button" className={workbench.secondary} onClick={() => destinations.refetch()}>Reintentar destinos</button></>
            : <select id="parking-destination" name="establishmentId" value={values.establishmentId} aria-invalid={Boolean(errors.establishmentId)}
              aria-describedby={errors.establishmentId ? "parking-destination-error" : undefined} onChange={event => change("establishmentId", event.target.value)}>
              {destinations.data.items.map(item => <option key={item.id} value={item.id}>{item.tradeName}{item.active ? "" : " · Inactivo"}</option>)}
            </select>}
          {errors.establishmentId && <p id="parking-destination-error" className={shared.fieldError}>{errors.establishmentId}</p>}</div>}
      </fieldset>
      <div className={shared.actions}>
        {!uncertain && <button className={workbench.button} disabled={mutation.isPending} type="submit">{mutation.isPending ? "Guardando bloque…" : "Guardar bloque"}</button>}
        {!uncertain && <button className={workbench.secondary} disabled={mutation.isPending} type="button" onClick={onClose}>{block ? "Volver al detalle" : "Descartar formulario"}</button>}
        {(uncertain || feedback) && <button className={workbench.secondary} disabled={mutation.isPending} type="button" onClick={onInspect}>Consultar estado actual</button>}
      </div>
    </form>
  </section>;
}
