import AccountDialog from "../../../../../account/AccountDialog.jsx";
import workbench from "../../../../../management/workbench.module.css";
import admin from "../../../../adminWorkbench.module.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { AuthRequestError, getCsrf } from "../../../../../auth/auth.js";
import { sessionKey } from "../../../../../auth/session.js";
import { adminCreditsKey } from "../../../../../credits.js";
import { reasonLabels, sendAdjustment } from "../../../credits.js";
import styles from "../../../../../workspace.module.css";
import local from "../../../AdminCreditsPage.module.css";

export default function AdjustmentForm({ actor, target, ready, balance, onAccessError, onLockChange, onConfirmed, onInspect }) {
  const client = useQueryClient(), request = useRef(null), busy = useRef(false), confirmButton = useRef(null), message = useRef(null), opener = useRef(null), reviewButton = useRef(null);
  const restoreReviewFocus = useRef(false);
  const [dialog, setDialog] = useState(null);
  const [increase, setIncrease] = useState(true), [amount, setAmount] = useState(""), [reason, setReason] = useState(""), [comment, setComment] = useState("");
  const [localMode, setMode] = useState("editing"), [localProposal, setProposal] = useState(null), [feedback, setFeedback] = useState(null), [result, setResult] = useState(null);
  const mutationKey = [...adminCreditsKey(actor.id, target), "adjustment"];
  const previous = useMutationState({ filters: { mutationKey, exact: true }, select: entry => ({
    status: entry.state.status, proposal: entry.state.variables?.proposal, uncertain: entry.state.error?.uncertain,
  }) }).at(-1);
  const unresolved = previous?.status === "pending" || previous?.uncertain ? previous.proposal : null;
  const proposal = localProposal ?? unresolved;
  const mode = localMode === "editing" && unresolved ? previous.status === "pending" ? "saving" : "uncertain" : localMode;
  const projectedBalance = proposal && balance !== undefined ? balance + (proposal.increase ? proposal.body.amount : -proposal.body.amount) : null;
  const parsedAmount = Number(amount);
  const validAmount = /^\d+$/u.test(amount) && Number.isSafeInteger(parsedAmount) && parsedAmount > 0 && parsedAmount <= 2147483647;
  const mutation = useMutation({ mutationKey, meta: { private: true }, retry: false, gcTime: Infinity,
    mutationFn: async ({ proposal: value, signal, source }) => {
      let submitted = false;
      try {
        const csrfToken = await getCsrf({ signal }); signal.throwIfAborted();
        if (client.getQueryData(sessionKey) !== source) throw new DOMException("Session changed", "AbortError");
        submitted = true;
        return await sendAdjustment(value.target, value.increase, value.body, { signal, csrfToken });
      } catch (error) {
        if (submitted && error.name === "AbortError") throw new AuthRequestError(undefined, { uncertain: true });
        throw error;
      }
    },
  });
  useEffect(() => { onLockChange(["reviewing", "saving", "checking"].includes(mode)); }, [mode, onLockChange]);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => { if (mode === "reviewing") confirmButton.current?.focus(); }, [mode]);
  useEffect(() => { if (feedback || result) message.current?.focus(); }, [feedback, result]);
  useLayoutEffect(() => {
    if (mode !== "editing" || !ready || !restoreReviewFocus.current) return;
    restoreReviewFocus.current = false;
    reviewButton.current?.focus({ preventScroll: true });
  }, [mode, ready]);
  useEffect(() => {
    if (!["saving", "uncertain", "checking"].includes(mode)) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [mode]);
  function review(event) {
    event.preventDefault();
    if (!ready || mode !== "editing") return;
    if (!/^\d+$/u.test(amount) || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0 || Number(amount) > 2147483647 ||
        !Object.hasOwn(reasonLabels, reason) || !comment.trim() || comment.includes("\0")) {
      setFeedback({ error: true, text: "Introduce una cantidad entera positiva, selecciona un motivo y escribe un comentario obligatorio." }); return;
    }
    if (!increase && Number(amount) > balance) {
      setFeedback({ error: true, text: "El saldo disponible no permite realizar la reducción." });
      return;
    }
    setProposal({ target: { ...target }, increase, body: { amount: Number(amount), reasonType: reason, comment } });
    setFeedback(null); setMode("reviewing");
  }
  const forget = () => client.getMutationCache().findAll({ mutationKey, exact: true }).forEach(entry => client.getMutationCache().remove(entry));
  async function send() {
    if (busy.current || mode !== "reviewing" || !proposal || !ready || projectedBalance < 0) return;
    busy.current = true; setMode("saving"); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey), current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === source;
    try {
      const confirmed = await mutation.mutateAsync({ proposal, signal: controller.signal, source });
      if (!current()) return;
      setResult(confirmed); setMode("confirmed"); setProposal(null); forget(); onConfirmed(confirmed);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      if (error.uncertain) {
        setMode("uncertain"); setFeedback({ error: true, text: "No se ha podido confirmar el resultado del ajuste. No lo reenvíes: podrías duplicarlo." });
      } else {
        forget(); setProposal(null); setMode("editing"); setFeedback({ error: true, text: error.status === 409
          ? "El saldo disponible no permite realizar la reducción. Actualiza el saldo y revisa los datos."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revisa cantidad, motivo y comentario."
            : error.status === 404 ? "No se ha encontrado la cuenta seleccionada. Consulta de nuevo los destinatarios."
              : "No se ha podido preparar el ajuste. Revisa la conexión y los datos antes de confirmarlo de nuevo." });
      }
    } finally { busy.current = false; }
  }
  async function inspect() {
    if (busy.current) return;
    busy.current = true; setMode("checking"); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    const source = client.getQueryData(sessionKey);
    try {
      const known = await onInspect();
      if (!controller.signal.aborted && client.getQueryData(sessionKey) === source) {
        setMode("uncertain"); setFeedback({ error: !known, text: known
          ? "Saldo e historial consultados. Estos datos no confirman por sí solos el resultado del ajuste; no se reenviará."
          : "No se ha podido consultar el estado actual. El ajuste sigue sin confirmarse y no se reenviará." });
      }
    } finally { busy.current = false; }
  }
  const open = dialog ?? Boolean(unresolved);
  function close() {
    if (busy.current || ["saving", "checking", "reviewing"].includes(mode)) return;
    if (mode === "editing" && (!increase || amount || reason || comment) && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    if (mode === "editing") { setIncrease(true); setAmount(""); setReason(""); setComment(""); setFeedback(null); }
    restoreReviewFocus.current = false;
    setDialog(false);
  }
  function cancelReview() {
    restoreReviewFocus.current = true;
    setMode("editing"); setProposal(null); setFeedback(null);
  }
  return <>
    <div className={admin.actions}>
      <button ref={opener} type="button" className={workbench.button} onClick={() => setDialog(true)}>
        {mode === "uncertain" ? "Consultar ajuste pendiente" : "Ajustar créditos"}
      </button>
    </div>
    {open && <AccountDialog eyebrow="Administración general" title="Ajustar créditos" titleId="adjustment-title"
      opener={opener} pending={["saving", "checking", "reviewing"].includes(mode)} onClose={close}>
    <div className={admin.content} aria-busy={["saving", "checking"].includes(mode)}>
    <p className={local.meta}>{target.kind === "user" ? "Cuenta personal" : "Cuenta promocional"} · Saldo disponible: {balance === undefined ? "No disponible" : `${new Intl.NumberFormat("es-ES").format(balance)} créditos`}</p>
    {feedback && <p ref={message} tabIndex={-1} role={feedback.error ? "alert" : "status"} className={feedback.error ? styles.error : styles.confirmation}>{feedback.text}</p>}
    <form noValidate onSubmit={review} hidden={mode !== "editing"}>
      <div className={local.adjustmentFields}>
        <div className={styles.field}><label htmlFor="adjustment-operation">Tipo de operación</label>
          <select id="adjustment-operation" value={increase ? "increase" : "decrease"} onChange={event => setIncrease(event.target.value === "increase")}>
            <option value="increase">Incrementar créditos</option><option value="decrease">Reducir créditos</option>
          </select>
        </div>
        <div className={styles.field}><label htmlFor="adjustment-amount">Cantidad de créditos</label><input id="adjustment-amount" required inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)} /></div>
        <div className={styles.field + " " + admin.full}><label htmlFor="adjustment-reason">Motivo del ajuste</label><select id="adjustment-reason" required value={reason} onChange={event => setReason(event.target.value)}>
          <option value="">Selecciona un motivo</option>{Object.entries(reasonLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></div>
        <div className={styles.field + " " + admin.full}><label htmlFor="adjustment-comment">Comentario justificativo</label><textarea id="adjustment-comment" rows={3} required value={comment} onChange={event => setComment(event.target.value)} /></div>
      </div>
      {validAmount && balance !== undefined && <dl className={local.preview}>
        <div><dt>Saldo actual</dt><dd>{new Intl.NumberFormat("es-ES").format(balance)}</dd></div>
        <div><dt>Ajuste</dt><dd className={increase ? local.active : local.debit}>{increase ? "+" : "−"}{new Intl.NumberFormat("es-ES").format(parsedAmount)}</dd></div>
        <div><dt>Saldo resultante</dt><dd>{new Intl.NumberFormat("es-ES").format(balance + (increase ? parsedAmount : -parsedAmount))}</dd></div>
      </dl>}
      <div className={admin.actions}><button ref={reviewButton} type="submit" className={workbench.button} disabled={!ready}>Revisar ajuste</button></div>
    </form>
    {proposal && ["reviewing", "saving"].includes(mode) && <AccountDialog eyebrow="Administración general" title="Revisión del ajuste"
      titleId="admin-adjustment-review" opener={reviewButton} pending={mode === "saving"} onClose={cancelReview}>
      <div className={admin.content}>
      <h3>{proposal.increase ? "Incremento" : "Reducción"} para {proposal.target.label}</h3>
      <p>{proposal.target.kind === "user" ? "Usuario" : "Establecimiento"} · ID {proposal.target.id} · {proposal.body.amount} créditos</p>
      <p>Motivo: {reasonLabels[proposal.body.reasonType]}</p><p>Comentario: {proposal.body.comment}</p>
      <dl className={local.reviewBalances}>
        <div><dt>Saldo actual</dt><dd>{balance === undefined ? "No disponible" : `${balance} créditos`}</dd></div>
        <div><dt>Saldo resultante estimado</dt><dd>{projectedBalance === null ? "No disponible" : `${projectedBalance} créditos`}</dd></div>
      </dl>
      {projectedBalance < 0 && <p role="alert" className={styles.error}>El saldo disponible no permite realizar la reducción.</p>}
      {mode === "reviewing" && <div className={admin.actions}>
        <button className={styles.secondary} type="button" onClick={cancelReview}>Cancelar revisión</button>
        <button ref={confirmButton} className={styles.button} type="button" disabled={!ready || projectedBalance < 0} onClick={send}>Confirmar ajuste</button>
      </div>}
      {mode === "saving" && <p role="status">Enviando el ajuste…</p>}
      </div>
    </AccountDialog>}
    {mode === "checking" && <p role="status">Consultando el estado actual…</p>}
    {mode === "uncertain" && <>
      {proposal && <p>{proposal.increase ? "Incremento" : "Reducción"} para {proposal.target.label} · ID {proposal.target.id} · {proposal.body.amount} créditos · {reasonLabels[proposal.body.reasonType]} · {proposal.body.comment}</p>}
      {!feedback && <p role="alert" className={styles.error}>Hay un ajuste de resultado incierto. No lo reenvíes: podrías duplicarlo.</p>}
      <p>Consultar el saldo y el historial permite revisar la cuenta, pero no acreditar por sí solo qué ocurrió con este envío. No se ofrece un reintento del ajuste.</p>
      <button className={styles.secondary} type="button" onClick={inspect}>Consultar estado del ajuste</button>
    </>}
    {result && <section aria-labelledby="adjustment-result">
      <h3 id="adjustment-result" ref={message} tabIndex={-1}>Ajuste confirmado</h3>
      <p>{target.label} · ID {target.id} · {result.direction === "credit" ? "Incremento" : "Reducción"} de {result.amount} créditos</p>
      <p>Motivo: {reasonLabels[result.reasonType]} · {result.comment}</p>
      <p>Saldo resultante del ajuste: {result.balanceAfter} créditos.</p><p>Movimiento {result.id} · <time dateTime={result.occurredAt}>{new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(new Date(result.occurredAt))}</time></p>
      <button type="button" className={styles.secondary} onClick={() => { setResult(null); setMode("editing"); setAmount(""); setReason(""); setComment(""); }}>Preparar otro ajuste</button>
    </section>}
    </div>
    </AccountDialog>}
  </>;
}
