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
import styles from "./BlockForm.module.css";

export default function BlockForm({ actor, establishmentId, block = null, onAccessError, onSaved, onInspect, onLockChange, disabled = false, readOnly = false, children }) {
  const client = useQueryClient(), admin = actor.administrativeRole === "general_administrator";
  const [values, setValues] = useState({ startsAt: block ? parkingInputTime(block.startsAt) : "", endsAt: block ? parkingInputTime(block.endsAt) : "",
    capacity: block ? String(block.capacity) : "", creditCost: block ? String(block.creditCost) : "0", establishmentId });
  const [occurrences, setOccurrences] = useState({ startsAt: block?.startsAt ?? "", endsAt: block?.endsAt ?? "" });
  const [errors, setErrors] = useState({}), [attempted, setAttempted] = useState(false), [feedback, setFeedback] = useState(null), [uncertain, setUncertain] = useState(false);
  const request = useRef(null), busy = useRef(false), form = useRef(null), message = useRef(null);
  const occupied = block ? block.capacity - block.availablePlaces : 0;
  const protectedFields = Boolean(block && (readOnly || occupied > 0));
  const destinations = useQuery({ ...adminEstablishmentsOptions(actor.id), enabled: Boolean(admin && block && !protectedFields) });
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
  function validate() {
    const nextErrors = {}, data = {};
    for (const name of ["startsAt", "endsAt"]) {
      const candidates = madridInstants(values[name]);
      const selected = candidates.length === 1 ? candidates[0] : candidates.find(value => value === occurrences[name] ||
        (block && values[name] === parkingInputTime(block[name]) && Date.parse(value) === Date.parse(occurrences[name])));
      if (!selected) nextErrors[name] = candidates.length > 1 ? "Esta hora se repite. Selecciona su desplazamiento UTC."
        : parkingMessages[name];
      else data[name] = block && values[name] === parkingInputTime(block[name]) && Date.parse(selected) === Date.parse(block[name]) ? block[name] : selected;
    }
    for (const name of ["capacity", "creditCost"]) {
      if (/^\d+$/u.test(values[name]) && Number(values[name]) > 2147483647) nextErrors[name] = "El valor máximo es 2147483647.";
      else if (!/^\d+$/u.test(values[name]) || !Number.isInteger(Number(values[name])) ||
          Number(values[name]) < (name === "capacity" ? 1 : 0)) nextErrors[name] = parkingMessages[name];
      else data[name] = Number(values[name]);
    }
    if (data.startsAt && data.endsAt && Date.parse(data.endsAt) <= Date.parse(data.startsAt)) nextErrors.endsAt = parkingMessages.endsAt;
    if (block && data.capacity < occupied) nextErrors.capacity = `La capacidad no puede ser inferior a ${occupied} plazas confirmadas.`;
    if (admin && block && !protectedFields) {
      if (!isIdentifier(values.establishmentId) || !destinations.data?.items.some(item => item.id === values.establishmentId)) nextErrors.establishmentId = parkingMessages.establishmentId;
      else data.establishmentId = values.establishmentId;
    }
    const changes = Object.fromEntries(Object.entries(data).filter(([name, value]) => !block || block[name] !== value));
    return { nextErrors, changes };
  }
  const { nextErrors, changes } = validate();
  const dirty = !block || values.startsAt !== parkingInputTime(block.startsAt) || values.endsAt !== parkingInputTime(block.endsAt) ||
    values.capacity !== String(block.capacity) || values.creditCost !== String(block.creditCost) || values.establishmentId !== establishmentId ||
    ["startsAt", "endsAt"].some(name => occurrences[name] && Date.parse(occurrences[name]) !== Date.parse(block[name]));
  async function submit(event) {
    event.preventDefault(); if (busy.current || uncertain || disabled || readOnly) return;
    setAttempted(true);
    if (Object.keys(nextErrors).length) {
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
        : error.status === 409 ? "No se puede guardar: la franja se solapa, el bloque está finalizado o cancelado, o las reservas confirmadas protegen sus datos. Consulta el estado actual y revisa los cambios."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revisa el horario, la capacidad, el coste y el establecimiento."
            : error.status === 404 ? "El bloque ya no existe en este establecimiento. Consulta el listado actualizado."
              : "No se ha podido preparar el guardado. Revisa la conexión antes de volver a intentarlo.");
    } finally { busy.current = false; if (!controller.signal.aborted) onLockChange(false); }
  }
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  return <section aria-busy={mutation.isPending}>
    {feedback && <p ref={message} tabIndex={-1} role="alert" className={shared.error}>{feedback}</p>}
    <form ref={form} noValidate onSubmit={submit}>
      <fieldset className={styles.fields} disabled={mutation.isPending || uncertain || disabled || readOnly} aria-label="Datos del bloque">
        {[['startsAt', 'Inicio'], ['endsAt', 'Fin']].map(([name, label]) => {
          const current = readOnly && block ? parkingInputTime(block[name]) : values[name];
          const candidates = madridInstants(current);
          const error = !readOnly && (errors[name] || (attempted && nextErrors[name]));
          return <div className={styles.field} key={name}>
            <label htmlFor={`parking-${name}`}>{label}</label>
            <input id={`parking-${name}`} name={name} type="datetime-local" step="any" required value={current} disabled={protectedFields}
              aria-invalid={Boolean(error)} aria-describedby={error ? `parking-${name}-error` : undefined} onChange={event => change(name, event.target.value)} />
            {candidates.length > 1 && <><label htmlFor={`parking-${name}-offset`}>Ocurrencia de {label.toLowerCase()}</label>
              <select id={`parking-${name}-offset`} disabled={protectedFields} value={candidates.find(value => value === (readOnly && block ? block[name] : occurrences[name]) ||
                (block && current === parkingInputTime(block[name]) && Date.parse(value) === Date.parse(readOnly ? block[name] : occurrences[name]))) ?? ""}
                onChange={event => setOccurrences(previous => ({ ...previous, [name]: event.target.value }))}>
                <option value="">Selecciona una ocurrencia</option>{candidates.map((value, index) => <option value={value} key={value}>{index === 0 ? "Primera" : "Segunda"} · {offsetLabel(value)}</option>)}
              </select></>}
            {error && <p className={shared.fieldError} id={`parking-${name}-error`}>{error}</p>}
          </div>;
        })}
        {[['capacity', 'Capacidad'], ['creditCost', 'Coste en créditos']].map(([name, label]) => <div className={styles.field} key={name}>
          <label htmlFor={`parking-${name}`}>{label}</label><input id={`parking-${name}`} name={name} inputMode="numeric" required
            disabled={name === "creditCost" && protectedFields} value={readOnly && block ? String(block[name]) : values[name]} aria-invalid={Boolean(!readOnly && (errors[name] || (attempted && nextErrors[name])))} aria-describedby={!readOnly && (errors[name] || (attempted && nextErrors[name])) ? `parking-${name}-error` : undefined} onChange={event => change(name, event.target.value)} />
          {!readOnly && (errors[name] || (attempted && nextErrors[name])) && <p className={shared.fieldError} id={`parking-${name}-error`}>{errors[name] || nextErrors[name]}</p>}</div>)}
        {admin && block && <div className={styles.field}><label htmlFor="parking-destination">Establecimiento de destino</label>
          {protectedFields ? <select id="parking-destination" disabled value={establishmentId}><option value={establishmentId}>{establishmentId}</option></select>
            : destinations.isPending || destinations.isFetching ? <p role="status">Cargando destinos…</p> : destinations.isError ? <>
            <p role="alert">No se han podido cargar los destinos.</p><button type="button" className={workbench.secondary} onClick={() => destinations.refetch()}>Reintentar destinos</button></>
            : <select id="parking-destination" name="establishmentId" value={values.establishmentId} aria-invalid={Boolean(errors.establishmentId)}
              aria-describedby={errors.establishmentId ? "parking-destination-error" : undefined} onChange={event => change("establishmentId", event.target.value)}>
              {destinations.data.items.map(item => <option key={item.id} value={item.id}>{item.tradeName}{item.active ? "" : " · Inactivo"}</option>)}
            </select>}
          {(errors.establishmentId || (attempted && nextErrors.establishmentId)) && <p id="parking-destination-error" className={shared.fieldError}>{errors.establishmentId || nextErrors.establishmentId}</p>}</div>}
      </fieldset>
      <div className={styles.actions}>
        {children}
        {(uncertain || feedback) && <button className={workbench.secondary} disabled={mutation.isPending} type="button" onClick={onInspect}>Consultar estado actual</button>}
        {!uncertain && !readOnly && <button className={workbench.button} disabled={mutation.isPending || disabled || !dirty} type="submit">{mutation.isPending ? "Guardando bloque…" : "Guardar"}</button>}
      </div>
    </form>
  </section>;
}
