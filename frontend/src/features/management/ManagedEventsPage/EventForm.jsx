import workbench from "../workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { adminEstablishmentsOptions } from "../../establishments/administration.js";
import {
  formatParkingTime,
  madridInstants,
  offsetLabel,
  parkingInputTime,
} from "../../parking/dates.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { saveEvent } from "../managedEvents.js";
import shared from "../../workspace.module.css";
import layout from "../ActivityDetails.module.css";
import ActivityStatusFields from "../ActivityStatusFields.jsx";
import { coordinatedActivitySave } from "../coordinatedActivitySave.js";
import UnavailableActivityField from "../UnavailableActivityField.jsx";

const times = [
  ["startsAt", "Inicio"],
  ["expectedEndAt", "Fin previsto"],
  ["registrationStartsAt", "Apertura de inscripción"],
  ["registrationEndsAt", "Cierre de inscripción"],
];
const booking = [
  "capacity",
  "creditCost",
  "registrationStartsAt",
  "registrationEndsAt",
];
const labels = {
  title: "Título",
  description: "Descripción",
  accessMode: "Modalidad",
  startsAt: "Inicio",
  expectedEndAt: "Fin previsto",
  capacity: "Capacidad",
  creditCost: "Coste en créditos",
  registrationStartsAt: "Apertura de inscripción",
  registrationEndsAt: "Cierre de inscripción",
};
const modeLabels = {
  informational: "Informativo",
  registered_users: "Reservable para usuarios",
  active_members: "Exclusivo para socios",
};
const persistedValue = (key, value) =>
  value == null
    ? "Sin indicar"
    : key === "accessMode"
      ? modeLabels[value]
      : times.some(([field]) => field === key)
        ? formatParkingTime(value)
        : String(value);
const initial = (event, id) => ({
  title: event?.title ?? "",
  description: event?.description ?? "",
  accessMode: event?.accessMode ?? "informational",
  startsAt: event ? parkingInputTime(event.startsAt) : "",
  expectedEndAt: event ? parkingInputTime(event.expectedEndAt) : "",
  registrationStartsAt: event?.registrationStartsAt
    ? parkingInputTime(event.registrationStartsAt)
    : "",
  registrationEndsAt: event?.registrationEndsAt
    ? parkingInputTime(event.registrationEndsAt)
    : "",
  capacity: event?.capacity == null ? "" : String(event.capacity),
  creditCost: event?.creditCost == null ? "" : String(event.creditCost),
  establishmentId: id,
});
export default function EventForm({
  actor,
  establishmentId,
  event = null,
  onAccessError,
  onDirty,
  onBusy,
  onSaved,
  onClose,
  onRefresh,
  onCloseGuard,
  onCanSave,
  inline = false,
  management = false,
}) {
  const client = useQueryClient(),
    admin = actor.administrativeRole === "general_administrator",
    [baseline, setBaseline] = useState(event),
    [values, setValues] = useState(() => initial(event, establishmentId)),
    [occurrences, setOccurrences] = useState(() =>
      Object.fromEntries(times.map(([key]) => [key, event?.[key] ?? ""])),
    ),
    [errors, setErrors] = useState({}),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [recovered, setRecovered] = useState(null),
    [checked, setChecked] = useState(false);
  const request = useRef(null),
    busy = useRef(false);
  const [published, setPublished] = useState(
      () => event?.publicationStatus === "published",
    ),
    [cancelled, setCancelled] = useState(() => Boolean(event?.cancelled));
  const stateChanged = Boolean(
    baseline &&
    (published !== (baseline.publicationStatus === "published") ||
      cancelled !== baseline.cancelled),
  );
  const destinations = useQuery({
    ...adminEstablishmentsOptions(actor.id),
    enabled: admin && Boolean(event),
  });
  const denied = useParkingAccess(destinations.error, onAccessError);
  useEffect(() => {
    if (!management) return;
    const changed =
      JSON.stringify(values) !==
        JSON.stringify(initial(baseline, establishmentId)) ||
      stateChanged ||
      times.some(
        ([key]) =>
          baseline?.[key] &&
          occurrences[key] &&
          Date.parse(occurrences[key]) !== Date.parse(baseline[key]),
      );
    const requiredTimes = times.filter(
      ([key]) =>
        values.accessMode !== "informational" ||
        !key.startsWith("registration"),
    );
    const instants = requiredTimes.map(([key]) => {
      const choices = madridInstants(values[key]);
      return choices.length === 1
        ? choices[0]
        : choices.find(
            (value) => Date.parse(value) === Date.parse(occurrences[key]),
          );
    });
    const validTimes =
      instants.every(Boolean) &&
      Date.parse(instants[1]) > Date.parse(instants[0]) &&
      (instants.length === 2 ||
        (Date.parse(instants[2]) < Date.parse(instants[3]) &&
          Date.parse(instants[3]) <= Date.parse(instants[0])));
    const validNumbers =
      values.accessMode === "informational" ||
      ["capacity", "creditCost"].every(
        (key) =>
          /^\d+$/u.test(values[key]) &&
          Number(values[key]) >= (key === "capacity" ? 1 : 0) &&
          Number(values[key]) <= 2147483647,
      );
    const confirmed =
      baseline?.capacity != null &&
      baseline.availablePlaces < baseline.capacity;
    const original = initial(baseline, establishmentId);
    const validProtection =
      !confirmed ||
      ([
        "startsAt",
        "expectedEndAt",
        "accessMode",
        "creditCost",
        "establishmentId",
      ].every((key) => values[key] === original[key]) &&
        Number(values.capacity) >=
          baseline.capacity - baseline.availablePlaces);
    const valid =
      [values.title, values.description].every(
        (value) => value.trim() && !value.includes("\0"),
      ) &&
      validTimes &&
      validNumbers &&
      validProtection &&
      (!admin ||
        values.establishmentId === establishmentId ||
        destinations.data?.items.some(
          (item) => item.id === values.establishmentId,
        ));
    onDirty(changed);
    onCanSave?.(Boolean(changed && valid && !pending && !uncertain));
  }, [
    management,
    values,
    baseline,
    establishmentId,
    stateChanged,
    occurrences,
    admin,
    destinations.data,
    pending,
    uncertain,
    onDirty,
    onCanSave,
  ]);
  useEffect(
    () => () => {
      request.current?.abort();
      onBusy(false);
    },
    [onBusy],
  );
  useEffect(() => {
    onCloseGuard?.(pending || uncertain);
    return () => onCloseGuard?.(false);
  }, [pending, uncertain, onCloseGuard]);
  function change(key, value) {
    const next = { ...values, [key]: value };
    setValues(next);
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    if (times.some(([name]) => name === key))
      setOccurrences((previous) => ({ ...previous, [key]: "" }));
    onDirty(
      JSON.stringify(next) !==
        JSON.stringify(initial(baseline, establishmentId)),
    );
    setMessage("");
  }
  function choose(key, value) {
    setOccurrences((previous) => ({ ...previous, [key]: value }));
    onDirty(true);
  }
  async function submit(e) {
    e.preventDefault();
    if (busy.current || uncertain) return;
    const issues = {},
      data = {
        title: values.title,
        description: values.description,
        accessMode: values.accessMode,
      };
    for (const key of ["title", "description"])
      if (!values[key].trim() || values[key].includes("\0"))
        issues[key] = "Este campo es obligatorio.";
    for (const [key] of times.filter(
      ([name]) =>
        values.accessMode !== "informational" ||
        !name.startsWith("registration"),
    )) {
      const candidates = madridInstants(values[key]);
      const chosen =
        candidates.length === 1
          ? candidates[0]
          : candidates.find(
              (value) =>
                value === occurrences[key] ||
                (baseline?.[key] &&
                  values[key] === parkingInputTime(baseline[key]) &&
                  Date.parse(value) === Date.parse(occurrences[key])),
            );
      if (!chosen)
        issues[key] =
          candidates.length > 1
            ? "Esta hora se repite. Selecciona una ocurrencia."
            : "Introduce una fecha válida que exista en Europe/Madrid.";
      else
        data[key] =
          baseline?.[key] &&
          values[key] === parkingInputTime(baseline[key]) &&
          Date.parse(chosen) === Date.parse(baseline[key])
            ? baseline[key]
            : chosen;
    }
    if (values.accessMode === "informational")
      for (const key of booking) data[key] = null;
    else
      for (const key of ["capacity", "creditCost"]) {
        const number = Number(values[key]);
        if (
          !/^\d+$/u.test(values[key]) ||
          !Number.isInteger(number) ||
          number < (key === "capacity" ? 1 : 0) ||
          number > 2147483647
        )
          issues[key] = "Introduce un entero válido.";
        else data[key] = number;
      }
    if (
      data.startsAt &&
      data.expectedEndAt &&
      Date.parse(data.expectedEndAt) <= Date.parse(data.startsAt)
    )
      issues.expectedEndAt = "El fin debe ser posterior al inicio.";
    if (
      data.registrationStartsAt &&
      data.registrationEndsAt &&
      (Date.parse(data.registrationStartsAt) >=
        Date.parse(data.registrationEndsAt) ||
        Date.parse(data.registrationEndsAt) > Date.parse(data.startsAt))
    )
      issues.registrationEndsAt =
        "El cierre debe ser posterior a la apertura y no posterior al inicio.";
    if (admin && baseline && values.establishmentId !== establishmentId) {
      if (
        !destinations.data?.items.some(
          (item) => item.id === values.establishmentId,
        )
      )
        issues.establishmentId = "Selecciona un establecimiento válido.";
      else data.establishmentId = values.establishmentId;
    }
    if (Object.keys(issues).length) {
      setErrors(issues);
      setMessage("Revisa los campos indicados.");
      return;
    }
    const changes = baseline
      ? Object.fromEntries(
          Object.entries(data).filter(
            ([key, value]) => value !== baseline[key],
          ),
        )
      : data;
    if (
      baseline &&
      data.accessMode === "informational" &&
      baseline.accessMode !== "informational"
    )
      for (const key of booking) changes[key] = null;
    if (!Object.keys(changes).length && !(management && stateChanged)) {
      setMessage("No hay cambios que guardar.");
      return;
    }
    if (
      management && baseline &&
      published !== (baseline.publicationStatus === "published") &&
      !window.confirm(
        published
          ? "¿Confirmas la publicación de la actividad?"
          : "¿Confirmas la retirada? Puede rechazarse si hay reservas futuras confirmadas; no cancela reservas ni devuelve créditos.",
      )
    )
      return;
    if (
      management && baseline &&
      cancelled &&
      !baseline.cancelled &&
      !window.confirm(
        "La cancelación es irreversible: cancela las reservas confirmadas y devuelve los créditos correspondientes. No cambia automáticamente el estado de publicación. ¿Confirmas la cancelación?",
      )
    )
      return;
    busy.current = true;
    onBusy(true);
    setPending(true);
    setErrors({});
    setMessage("");
    const controller = new AbortController();
    request.current = controller;
    const source = client.getQueryData(sessionKey),
      current = () =>
        !controller.signal.aborted &&
        client.getQueryData(sessionKey) === source;
    try {
      const token = await getCsrf({ signal: controller.signal });
      const result = management && baseline
        ? await coordinatedActivitySave({
            activity: baseline,
            changes,
            published,
            cancelled,
            token,
            signal: controller.signal,
          })
        : await saveEvent(
            establishmentId,
            baseline?.id,
            changes,
            token,
            controller.signal,
          );
      if (current()) await onSaved(result);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) {
        await onAccessError(error.status, source);
        return;
      }
      const partial = Boolean(error.completedOperations?.length);
      setErrors(error.fieldErrors ?? {});
      setUncertain(Boolean(error.uncertain || partial));
      setMessage(
        partial
          ? `Se completaron: ${error.completedOperations.join(", ")}. La operación de ${error.failedOperation} ${error.uncertain ? "tiene un resultado incierto" : "ha fallado"}; no se ejecutaron las posteriores. Consulta el estado antes de continuar.`
          : error.uncertain
            ? "No se conoce el resultado. Consulta el estado antes de decidir si vuelves a enviar."
            : error.status === 409
              ? `La operación de ${error.failedOperation ?? "guardado"} no está permitida por el estado o las reservas confirmadas.`
              : error.status === 404
                ? "El evento no está disponible en este establecimiento."
                : error.status === 422
                  ? "El servidor ha rechazado los datos. Revisa el formulario."
                  : "No se ha podido guardar el evento.",
      );
    } finally {
      busy.current = false;
      if (!controller.signal.aborted) {
        setPending(false);
        onBusy(false);
      }
    }
  }
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  return (
    <section
      className={inline ? layout.inlineForm : workbench.panel}
      aria-busy={pending}
    >
      {!inline && <h3>{baseline ? "Editar evento" : "Crear evento"}</h3>}
      {message && (
        <p role="alert" className={shared.error}>
          {message}
        </p>
      )}
      {uncertain && (
        <button
          type="button"
          className={workbench.secondary}
          onClick={async () => {
            const result = await onRefresh(
              baseline && admin ? values.establishmentId : undefined,
            );
            if (result.isSuccess) {
              setRecovered(result.data);
              setChecked(true);
            } else
              setMessage(
                "No se ha podido consultar el estado. Inténtalo de nuevo.",
              );
          }}
        >
          Consultar estado actual
        </button>
      )}
      {checked && (
        <section className={shared.confirmation}>
          <h4>Estado persistido</h4>
          {baseline ? (
            <dl>
              {[
                "title",
                "description",
                "accessMode",
                "startsAt",
                "expectedEndAt",
                ...booking,
              ].map((key) => (
                <div key={key}>
                  <dt>{labels[key]}</dt>
                  <dd>{persistedValue(key, recovered?.[key])}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>
              Consulta el listado actualizado antes de decidir si intentas crear
              otro evento.
            </p>
          )}
          {baseline && recovered?.establishmentId !== establishmentId ? (
            <button
              type="button"
              className={workbench.secondary}
              onClick={() => onSaved(recovered)}
            >
              Ir al establecimiento de destino
            </button>
          ) : (
            <button
              type="button"
              className={workbench.secondary}
              onClick={() => {
                if (baseline && recovered) {
                  setBaseline(recovered);
                  onDirty(
                    JSON.stringify(values) !==
                      JSON.stringify(initial(recovered, establishmentId)),
                  );
                }
                setUncertain(false);
                setChecked(false);
                setMessage("");
              }}
            >
              Conservar borrador
            </button>
          )}
          <button
            type="button"
            className={workbench.secondary}
            onClick={onClose}
          >
            Descartar borrador
          </button>
        </section>
      )}
      <form
        id={inline ? "event-edit-form" : undefined}
        noValidate
        onSubmit={submit}
      >
        <div className={inline ? layout.editGrid : undefined}>
          <fieldset className={shared.fields} disabled={pending || uncertain}>
            <legend>Descripción</legend>
            {[
              ["title", "Título"],
              ["description", "Descripción"],
            ].map(([key, label]) => (
              <div className={shared.field} key={key}>
                <label htmlFor={`event-${key}`}>{label}</label>
                {key === "description" ? (
                  <textarea
                    id={`event-${key}`}
                    value={values[key]}
                    required
                    aria-invalid={Boolean(errors[key])}
                    aria-describedby={
                      errors[key] ? `event-${key}-error` : undefined
                    }
                    onChange={(e) => change(key, e.target.value)}
                  />
                ) : (
                  <input
                    id={`event-${key}`}
                    value={values[key]}
                    required
                    aria-invalid={Boolean(errors[key])}
                    aria-describedby={
                      errors[key] ? `event-${key}-error` : undefined
                    }
                    onChange={(e) => change(key, e.target.value)}
                  />
                )}
                {errors[key] && (
                  <p className={shared.fieldError} id={`event-${key}-error`}>
                    {errors[key]}
                  </p>
                )}
              </div>
            ))}
            <div className={shared.field}>
              <label htmlFor="event-mode">Modalidad</label>
              <select
                id="event-mode"
                aria-invalid={Boolean(errors.accessMode)}
                aria-describedby={
                  errors.accessMode ? "event-mode-error" : undefined
                }
                value={
                  management && values.accessMode === "active_members"
                    ? "registered_users"
                    : values.accessMode
                }
                onChange={(e) => change("accessMode", e.target.value)}
              >
                <option value="informational">Informativo</option>
                <option value="registered_users">
                  Reservable para usuarios
                </option>
                {!management && (
                  <option value="active_members">Exclusivo para socios</option>
                )}
              </select>
              {errors.accessMode && (
                <p className={shared.fieldError} id="event-mode-error">
                  {errors.accessMode}
                </p>
              )}
            </div>
          </fieldset>
          <fieldset className={shared.fields} disabled={pending || uncertain}>
            <legend>Programación e inscripción</legend>
            {times
              .filter(
                ([key]) =>
                  values.accessMode !== "informational" ||
                  !key.startsWith("registration"),
              )
              .map(([key, label]) => {
                const candidates = madridInstants(values[key]);
                return (
                  <div className={shared.field} key={key}>
                    <label htmlFor={`event-${key}`}>
                      {label}
                      {!management && " (Europe/Madrid)"}
                    </label>
                    <input
                      id={`event-${key}`}
                      type="datetime-local"
                      step="any"
                      required
                      value={values[key]}
                      aria-invalid={Boolean(errors[key])}
                      aria-describedby={
                        errors[key] ? `event-${key}-error` : undefined
                      }
                      onChange={(e) => change(key, e.target.value)}
                    />
                    {candidates.length > 1 && (
                      <>
                        <label htmlFor={`event-${key}-offset`}>
                          Ocurrencia de {label.toLowerCase()}
                        </label>
                        <select
                          id={`event-${key}-offset`}
                          value={
                            candidates.find(
                              (value) =>
                                value === occurrences[key] ||
                                (baseline?.[key] &&
                                  values[key] ===
                                    parkingInputTime(baseline[key]) &&
                                  Date.parse(value) ===
                                    Date.parse(occurrences[key])),
                            ) ?? ""
                          }
                          onChange={(e) => choose(key, e.target.value)}
                        >
                          <option value="">Selecciona una ocurrencia</option>
                          {candidates.map((value, index) => (
                            <option key={value} value={value}>
                              {index ? "Segunda" : "Primera"} ·{" "}
                              {offsetLabel(value)}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    {errors[key] && (
                      <p
                        id={`event-${key}-error`}
                        className={shared.fieldError}
                      >
                        {errors[key]}
                      </p>
                    )}
                  </div>
                );
              })}
            {values.accessMode !== "informational" &&
              [
                ["capacity", "Capacidad"],
                ["creditCost", "Coste en créditos"],
              ].map(([key, label]) => (
                <div className={shared.field} key={key}>
                  <label htmlFor={`event-${key}`}>{label}</label>
                  <input
                    id={`event-${key}`}
                    inputMode="numeric"
                    value={values[key]}
                    aria-invalid={Boolean(errors[key])}
                    aria-describedby={
                      errors[key] ? `event-${key}-error` : undefined
                    }
                    onChange={(e) => change(key, e.target.value)}
                  />
                  {errors[key] && (
                    <p id={`event-${key}-error`} className={shared.fieldError}>
                      {errors[key]}
                    </p>
                  )}
                </div>
              ))}
            {management && !baseline && (
              <UnavailableActivityField id="event-destination" label="Establecimiento de destino" select />
            )}
            {admin && baseline && (
              <div className={shared.field}>
                <label htmlFor="event-destination">
                  Establecimiento de destino
                </label>
                {destinations.isPending ? (
                  <p role="status">Cargando destinos…</p>
                ) : destinations.isError ? (
                  <button type="button" onClick={() => destinations.refetch()}>
                    Reintentar destinos
                  </button>
                ) : (
                  <select
                    id="event-destination"
                    aria-invalid={Boolean(errors.establishmentId)}
                    aria-describedby={
                      errors.establishmentId
                        ? "event-destination-error"
                        : undefined
                    }
                    value={values.establishmentId}
                    onChange={(e) => change("establishmentId", e.target.value)}
                  >
                    {destinations.data.items.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.tradeName}
                        {item.active ? "" : " · Inactivo"}
                      </option>
                    ))}
                  </select>
                )}
                {errors.establishmentId && (
                  <p id="event-destination-error" className={shared.fieldError}>
                    {errors.establishmentId}
                  </p>
                )}
              </div>
            )}
          </fieldset>
          {inline && baseline && (
            <>
              {!management && (
                <div className={layout.readOnly}>
                  Estado
                  <strong>
                    {
                      {
                        unpublished: "No publicado",
                        published: "Publicado",
                        withdrawn: "Retirado",
                      }[baseline.publicationStatus]
                    }{" "}
                    · {baseline.cancelled ? "Cancelado" : "No cancelado"}
                  </strong>
                </div>
              )}
              {values.accessMode !== "informational" && (
                <div className={`${layout.readOnly} ${layout.availability}`}>
                  Plazas disponibles
                  <strong>{baseline.availablePlaces ?? "Sin indicar"}</strong>
                </div>
              )}
            </>
          )}
          {inline && !baseline && values.accessMode !== "informational" && (
            <UnavailableActivityField id="event-availablePlaces" label="Plazas disponibles" availability />
          )}
        </div>
        {management && (
          <ActivityStatusFields
            activity={baseline ?? { type: "event" }}
            creating={!baseline}
            published={published}
            cancelled={cancelled}
            onPublished={setPublished}
            onCancelled={setCancelled}
            disabled={pending || uncertain}
          >
            <label>
              <input
                type="checkbox"
                checked={values.accessMode === "active_members"}
                disabled={
                  values.accessMode === "informational" || pending || uncertain
                }
                onChange={(event) =>
                  change(
                    "accessMode",
                    event.target.checked
                      ? "active_members"
                      : "registered_users",
                  )
                }
              />{" "}
              Exclusivo para socios
            </label>
          </ActivityStatusFields>
        )}
        {!inline && (
          <div className={shared.actions}>
            <button
              className={workbench.button}
              disabled={pending || uncertain}
            >
              {pending ? "Guardando…" : "Guardar evento"}
            </button>
            <button
              type="button"
              className={workbench.secondary}
              disabled={pending || uncertain}
              onClick={onClose}
            >
              Cancelar
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
