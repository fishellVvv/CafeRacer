import workbench from "../../../../management/workbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../../auth/auth.js";
import { sessionKey } from "../../../../auth/session.js";
import { creditsKey } from "../../../../credits.js";
import { blockOptions, cancelBlock, parkingKey } from "../../../parking.js";
import shared from "../../../../workspace.module.css";
import styles from "../BlockForm/BlockForm.module.css";
import { useNotification } from "../../../../../app/NotificationProvider/useNotification.js";

export default function BlockCancellation({ block, actor, establishmentId, onAccessError, onLockChange, onInspect, disabled = false }) {
  const notify = useNotification();
  const client = useQueryClient(), busy = useRef(false), controller = useRef(null);
  const [mode, setMode] = useState("idle"), [message, setMessage] = useState(""), [now, setNow] = useState(Date.now);
  useEffect(() => {
    const delay = Date.parse(block.endsAt) - now;
    if (delay <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(delay, 2147483647));
    return () => clearTimeout(timer);
  }, [block.endsAt, now]);
  const mutation = useMutation({ retry: false, meta: { private: true }, gcTime: 0,
    mutationFn: async ({ signal, source }) => {
      const csrfToken = await getCsrf({ signal });
      signal.throwIfAborted();
      if (client.getQueryData(sessionKey) !== source) throw new DOMException("Session changed", "AbortError");
      return cancelBlock(establishmentId, block.id, { signal, csrfToken });
    } });
  useEffect(() => () => { controller.current?.abort(); onLockChange(false); }, [onLockChange]);
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: parkingKey(actor.id) }),
    client.invalidateQueries({ queryKey: creditsKey(actor.id) }),
    client.invalidateQueries({ queryKey: ["private", "managed-reservations", actor.id, establishmentId] }),
  ]);
  async function submit() {
    if (busy.current || disabled || mode !== "reviewing") return;
    busy.current = true; onLockChange(true); setMode("saving"); setMessage("");
    const request = new AbortController(); controller.current = request;
    const source = client.getQueryData(sessionKey), current = () => !request.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const result = await mutation.mutateAsync({ signal: request.signal, source });
      if (!current()) return;
      client.setQueryData(blockOptions(actor.id, establishmentId, block.id).queryKey, result);
      notify?.({ type: "success", message: "Bloque cancelado." });
      await refresh();
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { onLockChange(false); await onAccessError(error.status, source); return; }
      setMode(error.uncertain ? "uncertain" : "rejected");
      setMessage(error.uncertain ? "El resultado es incierto. Comprueba el estado antes de decidir otra operación; no se repetirá el envío."
        : error.status === 404 ? "El bloque no está disponible en este establecimiento. Comprueba su estado."
          : error.status === 409 ? "El bloque ha cambiado o ha finalizado. Comprueba su estado actual."
            : "No se ha podido completar la solicitud. Comprueba el estado actual.");
    } finally { busy.current = false; }
  }
  async function inspect() {
    if (busy.current) return;
    busy.current = true; const source = client.getQueryData(sessionKey);
    try {
      const result = await onInspect();
      if (client.getQueryData(sessionKey) !== source) return;
      if (!result.isSuccess) { setMessage("No se ha podido comprobar el estado. Vuelve a intentarlo."); return; }
      await refresh(); onLockChange(false);
      setMode("checked"); setMessage(result.data.cancelled ? "La consulta muestra el bloque cancelado." : "La consulta muestra el bloque sin cancelar. Revisa sus condiciones antes de decidir.");
    } finally { busy.current = false; }
  }
  const allowed = !block.cancelled && Date.parse(block.endsAt) > now;
  return <section aria-label="Cancelación del bloque">
    {mode === "idle" && allowed && <button type="button" className={styles.destructive} disabled={disabled} onClick={() => setMode("reviewing")}>Cancelar</button>}
    {mode === "reviewing" && <section role="dialog" aria-labelledby="parking-cancel-title" className={shared.confirmation}>
      <h3 id="parking-cancel-title">Confirmar cancelación del bloque</h3>
      <p>La cancelación es irreversible, cancela todas las reservas confirmadas y devuelve automáticamente los créditos históricos consumidos.</p>
      <div className={shared.actions}><button type="button" className={workbench.button} disabled={disabled} onClick={submit}>Confirmar cancelación</button>
        <button type="button" className={workbench.secondary} onClick={() => setMode("idle")}>Volver</button></div>
    </section>}
    {mode === "saving" && <p role="status">Cancelando el bloque…</p>}
    {message && <p role={mode === "checked" ? "status" : "alert"}>{message}</p>}
    {["uncertain", "rejected"].includes(mode) && <button type="button" className={workbench.secondary} onClick={inspect}>Comprobar estado del bloque</button>}
    {mode === "checked" && allowed && <button type="button" className={workbench.secondary} onClick={() => { setMessage(""); setMode("reviewing"); }}>Revisar otra vez</button>}
  </section>;
}
