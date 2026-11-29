import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../auth/auth.js";
import { anonymousSession, replaceSession, sessionKey } from "../../../auth/session.js";
import { membershipKey, saveMembershipRequest } from "../../membership.js";
import styles from "../MembershipPage.module.css";

export default function MembershipRequest({ user, state, quote, onLockChange, onSuccess, actionLabel }) {
  const client = useQueryClient();
  const [mode, setMode] = useState("editing"), [acceptance, setAcceptance] = useState(null), [feedback, setFeedback] = useState(null);
  const request = useRef(null), busy = useRef(false), message = useRef(null);
  const pending = state.data?.pendingRequest;
  const ready = state.isSuccess && quote.isSuccess && !state.isFetching && !quote.isFetching;
  const needsAcceptance = !pending || pending.requiresAcceptance || quote.data?.plan !== pending.plan;
  const accepted = Boolean(acceptance && acceptance.quote === quote.data && acceptance.id === (pending?.id ?? null) &&
    acceptance.version === (pending?.conditionsVersion ?? null));
  useEffect(() => { onLockChange(mode !== "editing"); }, [mode, onLockChange]);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => { if (feedback) message.current?.focus(); }, [feedback]);

  function operationContext() {
    const controller = new AbortController(); request.current = controller;
    const session = client.getQueryData(sessionKey), cached = client.getQueryCache().find({ queryKey: membershipKey(user.id), exact: true });
    return { signal: controller.signal, session, current: () => !controller.signal.aborted && session?.authenticated && session.user.id === user.id &&
      client.getQueryData(sessionKey) === session && client.getQueryCache().find({ queryKey: membershipKey(user.id), exact: true }) === cached };
  }

  async function recover(operation) {
    setMode("checking"); setAcceptance(null);
    const results = await Promise.all([state.refetch(), quote.refetch()]);
    if (!operation.current()) return;
    if (results.some(result => result.error?.status === 401)) {
      await replaceSession(client, anonymousSession, { expected: operation.session }); return;
    }
    const confirmed = results.every(result => result.isSuccess);
    const currentRequest = results[0].data?.pendingRequest;
    const unchanged = confirmed && currentRequest && !currentRequest.requiresAcceptance && currentRequest.plan === results[1].data?.plan;
    setMode(confirmed ? "editing" : "uncertain");
    setFeedback({ kind: confirmed ? "notice" : "error", text: confirmed
      ? unchanged ? "Estado comprobado. La solicitud está registrada y no tiene cambios pendientes de aceptación."
        : "Estado y condiciones comprobados. Revisa los datos y acepta expresamente antes de realizar otro envío."
      : "No se ha podido comprobar el estado y las condiciones. Comprueba la solicitud antes de volver a enviarla." });
  }

  async function check() {
    if (busy.current) return;
    busy.current = true; onLockChange(true);
    const operation = operationContext();
    try { await recover(operation); }
    finally { busy.current = false; }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current || mode !== "editing" || !ready || !needsAcceptance || !accepted) return;
    busy.current = true; onLockChange(true); setMode("saving"); setFeedback(null); setAcceptance(null);
    const operation = operationContext(), terms = quote.data;
    try {
      const csrfToken = await getCsrf({ signal: operation.signal });
      if (!operation.current()) return;
      const updated = await saveMembershipRequest(pending, terms, { csrfToken, signal: operation.signal });
      if (!operation.current()) return;
      client.setQueryData(membershipKey(user.id), previous => ({ ...previous, pendingRequest: updated }));
      const text = pending
        ? "Solicitud actualizada. Permanece pendiente de confirmación administrativa."
        : "Solicitud registrada. Permanece pendiente de confirmación administrativa.";
      setMode("editing");
      void client.invalidateQueries({ queryKey: membershipKey(user.id) });
      onSuccess(text);
    } catch (error) {
      if (!operation.current()) return;
      if (error.status === 401) { await replaceSession(client, anonymousSession, { expected: operation.session }); return; }
      if (error.uncertain || [404, 409].includes(error.status)) {
        setFeedback({ kind: "error", text: error.status === 409
          ? "La solicitud o las condiciones han cambiado. Comprobando los datos actuales…"
          : "No se ha podido confirmar el resultado. Comprobando el estado antes de permitir otro envío…" });
        await recover(operation);
      } else {
        setMode("editing"); setFeedback({ kind: "error", text: error.status === 403
          ? "No se ha podido verificar la seguridad del envío. Revisa las condiciones y vuelve a aceptar para intentarlo."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revisa la modalidad y las condiciones antes de volver a aceptar."
            : "No se ha podido preparar el envío. Comprueba la conexión y vuelve a aceptar para intentarlo." });
      }
    } finally { busy.current = false; }
  }

  return <div aria-busy={mode === "saving" || mode === "checking"}>
    {feedback && <p ref={message} tabIndex={-1} role={feedback.kind === "error" ? "alert" : "status"}
      className={styles[feedback.kind]}>{feedback.text}</p>}
    {mode === "saving" && <p role="status">Guardando la solicitud…</p>}
    {mode === "checking" && <p role="status">Comprobando solicitud y condiciones…</p>}
    {mode === "uncertain" && <button className={styles.button} type="button" onClick={check}>Comprobar solicitud</button>}
    {ready && !needsAcceptance && <p className={styles.hint}>La solicitud no tiene cambios pendientes de aceptación.</p>}
    {ready && needsAcceptance && <form aria-label="Solicitud de membresía" onSubmit={submit} noValidate>
      <fieldset className={styles.acceptance} disabled={mode !== "editing"}>
        <legend className={styles.visuallyHidden}>Aceptación de condiciones</legend>
        <label className={styles.acceptanceLabel} htmlFor="membership-acceptance">
          <input id="membership-acceptance" type="checkbox" checked={accepted} aria-describedby="membership-quote-title"
            onChange={event => setAcceptance(event.target.checked ? { quote: quote.data, id: pending?.id ?? null, version: pending?.conditionsVersion ?? null } : null)} />
          Acepto las condiciones económicas y temporales mostradas.
        </label>
        <button className={styles.button} type="submit" disabled={!accepted || mode !== "editing"}>
          {actionLabel}
        </button>
      </fieldset>
    </form>}
  </div>;
}
