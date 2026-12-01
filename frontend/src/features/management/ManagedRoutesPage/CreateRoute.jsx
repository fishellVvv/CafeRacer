import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { createManagedRoute, routesKey } from "../managedRoutes.js";
import { initial, parseForm } from "../routeForm.js";
import shared from "../../workspace.module.css";
import styles from "../ActivityDetails.module.css";
import RouteFormFields from "./RouteFormFields.jsx";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

export default function CreateRoute({ actor, establishmentId, onAccessError, onCreated, onChecked, blocked, onBusy, onDirty, appearance = shared, management = false }) {
  const notify = useNotification();
  const client = useQueryClient(), [values, setValues] = useState(initial), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState("");
  const busy = useRef(false), request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { onBusy?.(pending || uncertain); return () => onBusy?.(false); }, [onBusy, pending, uncertain]);
  async function submit(event) {
    event.preventDefault(); if (busy.current || uncertain) return;
    const data = parseForm(values);
    if (!data) { setMessage("Revisa los campos obligatorios y los valores numéricos."); return; }
    busy.current = true; setPending(true); setMessage(""); const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      const route = await createManagedRoute(establishmentId, data, { signal: controller.signal, csrfToken });
      if (!current()) return;
      await client.invalidateQueries({ queryKey: routesKey(actor.id, establishmentId) });
      if (current()) onCreated(route);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      setUncertain(Boolean(error.uncertain));
      if (!error.uncertain && error.status !== 422) { notify?.({ type: "error", message: "No se ha podido crear la ruta." }); return; }
      setMessage(error.uncertain ? "No se ha podido confirmar la creación. Consulta el listado antes de volver a intentarlo." : error.status === 422 ? "Los datos no son válidos. Revisa el formulario." : "No se ha podido crear la ruta.");
    } finally { busy.current = false; if (!controller.signal.aborted) setPending(false); }
  }
  async function check() {
    await onChecked();
  }
  return <section className={appearance.panel}>{!management && <h2 className={appearance.subtitle}>Crear ruta</h2>}
    {message && <p role="alert" className={shared.error}>{message}</p>}
    {uncertain && <button type="button" className={appearance.secondary} onClick={check}>Consultar listado</button>}
    <form className={management ? styles.inlineForm : undefined} onSubmit={submit}><RouteFormFields management={management} values={values} prefix="route" disabled={pending || uncertain || blocked} onChange={(key, value) => { const next = { ...values, [key]: value }; setValues(next); onDirty?.(Object.values(next).some(Boolean)); }} />
      <div className={management ? styles.footer : undefined}><button className={appearance.button} type="submit" disabled={pending || uncertain || blocked || (management && !parseForm(values))}>{pending ? "Creando…" : management ? "Guardar" : "Crear ruta"}</button></div></form>
  </section>;
}

