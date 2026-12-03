import AccountDialog from "../../account/AccountDialog.jsx";
import admin from "../adminWorkbench.module.css";
import workbench from "../../management/workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { sessionKey } from "../../auth/session.js";
import { adminEstablishmentsKey } from "../../establishments/administration.js";
import { operationalKey } from "../../management/operational.js";
import { adminDetailKey, changeEstablishmentStatus } from "./establishments.js";
import shared from "../../workspace.module.css";
import styles from "./EstablishmentsPanel.module.css";

export default function StatusChange({ actor, item, onAccessError, onLockChange, onSaved, onInspect }) {
  const client = useQueryClient(), [mode, setMode] = useState("idle"), [message, setMessage] = useState(null);
  const request = useRef(null), busy = useRef(false), trigger = useRef(null), confirm = useRef(null), cancel = useRef(null), alert = useRef(null), restore = useRef(false);
  const active = !item.active, missingCoordinates = active && (item.latitude === null || item.longitude === null);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => {
    if (mode === "review") (missingCoordinates ? cancel : confirm).current?.focus();
    else if (mode === "conflict" || mode === "uncertain" || mode === "error") alert.current?.focus();
    else if (mode === "idle" && restore.current) { trigger.current?.focus(); restore.current = false; }
  }, [mode, missingCoordinates]);

  async function submit() {
    if (busy.current || missingCoordinates || mode !== "review") return;
    busy.current = true; setMode("saving"); onLockChange(true);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      await changeEstablishmentStatus(item.id, active, { csrfToken, signal: controller.signal });
      if (!current()) return;
      onSaved(active); setMode("idle");
      void client.invalidateQueries({ queryKey: adminDetailKey(actor.id, item.id), exact: true });
      void client.invalidateQueries({ queryKey: adminEstablishmentsKey(actor.id), exact: true });
      void client.invalidateQueries({ queryKey: operationalKey(actor.id, item.id), exact: true });
      void client.invalidateQueries({ queryKey: ["establishments", "list"], exact: true });
      void client.invalidateQueries({ queryKey: ["establishments", "detail", item.id], exact: true });
      void client.invalidateQueries({ queryKey: ["private", "parking"] });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      if (error.uncertain) {
        setMessage("No se ha podido confirmar el resultado. Consulta el estado persistido antes de decidir otra operación. No se repetirá el envío."); setMode("uncertain");
      } else if (error.status === 409) {
        setMessage(active ? "No se puede reactivar: comprueba que el estado no haya cambiado y que las coordenadas estén informadas."
          : "No se puede desactivar mientras existan reservas confirmadas pendientes de finalizar. Comprueba también si el estado ya ha cambiado.");
        setMode("conflict");
      } else {
        setMessage(error.status === 404 ? "No se ha encontrado el establecimiento. Consulta el estado actual."
          : "No se ha podido preparar la operación. Comprueba la conexión antes de intentarlo de nuevo.");
        setMode("error");
      }
    } finally { busy.current = false; }
  }

  useEffect(() => { onLockChange(["saving", "uncertain"].includes(mode)); }, [mode, onLockChange]);

  function close() { restore.current = true; setMode("idle"); }

  return <div className={styles.statusAction}>
    {["idle", "review", "saving"].includes(mode) && <button hidden={mode !== "idle"} ref={trigger} type="button" className={active ? workbench.secondary : styles.destructive} onClick={() => setMode("review")}>
      {active ? "Activar" : "Desactivar"}</button>}
    {(mode === "review" || mode === "saving") && <AccountDialog eyebrow="Administración general" title={active ? "Confirmar reactivación" : "Confirmar desactivación"}
      titleId="status-confirmation-title" opener={trigger} pending={mode === "saving"} onClose={close}>
      <div className={admin.content}>
      <p>Establecimiento: {item.tradeName} ({item.id}).</p>
      {active ? <p>Recuperará su visibilidad pública. No se restaurarán reservas canceladas ni recursos retirados.</p>
        : <p>Dejará de aparecer en las consultas públicas y no admitirá nuevas reservas. La desactivación no cancela reservas existentes ni devuelve créditos.</p>}
      {missingCoordinates && <p role="alert">Para reactivar, completa ambas coordenadas mediante la edición administrativa.</p>}
      <div className={admin.actions}>
        <button ref={confirm} type="button" className={shared.button} disabled={mode === "saving" || missingCoordinates} onClick={submit}>
          {mode === "saving" ? "Guardando…" : active ? "Confirmar reactivación" : "Confirmar desactivación"}</button>
        <button ref={cancel} type="button" className={shared.secondary} disabled={mode === "saving"} onClick={close}>Cancelar</button>
      </div>
      </div>
    </AccountDialog>}
    {["conflict", "uncertain", "error"].includes(mode) && <>
      <p ref={alert} tabIndex={-1} role="alert" className={shared.error}>{message}</p>
      <button type="button" className={shared.secondary} onClick={onInspect}>Consultar estado actual</button>
    </>}
  </div>;
}
