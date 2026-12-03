import AccountDialog from "../../../../account/AccountDialog.jsx";
import admin from "../../../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../../auth/auth.js";
import { sessionKey } from "../../../../auth/session.js";
import { membershipKey } from "../../../../account/membership.js";
import { creditsKey } from "../../../../credits.js";
import { membershipMoney, planLabels } from "../../../../membership.js";
import { confirmMembershipRequest, listKey, membershipRequestsKey } from "../../requests.js";
import shared from "../../../../workspace.module.css";
import styles from "../MembershipRequestsPanel.module.css";

const formatMembershipDate = value => value.split("-").reverse().join("/");

export default function MembershipConfirmation({ actor, request, query, page, onAccessError, onLockChange }) {
  const client = useQueryClient();
  const [mode, setMode] = useState("idle"), [proposal, setProposal] = useState(null), [feedback, setFeedback] = useState(null), [confirmed, setConfirmed] = useState(null);
  const busy = useRef(false), controller = useRef(null), recovery = useRef(null), message = useRef(null), confirmButton = useRef(null), resultHeading = useRef(null), reviewButton = useRef(null);
  const ready = query.isSuccess && !query.isFetching;
  const eligible = request && !request.requiresAcceptance && request.status === "pending";
  const reviewed = proposal === request && eligible && ready;
  useEffect(() => { onLockChange(mode !== "idle"); }, [mode, onLockChange]);
  useEffect(() => () => { controller.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => { if (confirmed) resultHeading.current?.focus(); else if (feedback) message.current?.focus(); else if (mode === "reviewing") confirmButton.current?.focus(); else if (mode === "idle") reviewButton.current?.focus(); }, [confirmed, feedback, mode]);

  function operationContext() {
    const active = new AbortController(); controller.current = active;
    const session = client.getQueryData(sessionKey), key = listKey(actor.id, page), cached = client.getQueryCache().find({ queryKey: key, exact: true });
    return { session, signal: active.signal, current: () => !active.signal.aborted && session?.authenticated && session.user.id === actor.id &&
      session.user.administrativeRole === "general_administrator" && client.getQueryData(sessionKey) === session &&
      client.getQueryCache().find({ queryKey: key, exact: true }) === cached };
  }

  function invalidatePersonal(subject) {
    void client.invalidateQueries({ queryKey: membershipKey(subject.applicant.id) });
    void client.invalidateQueries({ queryKey: creditsKey(subject.applicant.id) });
  }

  async function recover(operation, subject, uncertain) {
    recovery.current = { subject, uncertain }; setMode("checking"); setProposal(subject);
    const state = await query.refetch();
    if (!operation.current()) return;
    if ([401, 403].includes(state.error?.status)) { await onAccessError(state.error.status, operation.session); return; }
    const found = state.isSuccess && state.data.items.some(item => item.id === subject.id);
    invalidatePersonal(subject);
    setMode(state.isSuccess && (!uncertain || found) ? "idle" : "blocked");
    setFeedback({ kind: state.isSuccess ? "notice" : "error", text: !state.isSuccess
      ? "No se ha podido consultar el estado actual. Consulta de nuevo antes de realizar otro envío."
      : found ? "La solicitud aparece pendiente en la consulta actual. Revisa de nuevo sus datos y versión antes de confirmar; no se repetirá el envío automáticamente."
        : uncertain ? "La solicitud ya no aparece en esta página de pendientes. Su ausencia no demuestra una confirmación. El resultado del envío sigue sin verificarse y no se repetirá."
          : "La solicitud ya no aparece en esta página de pendientes. Este envío no ha confirmado la membresía. Selecciona una solicitud actual para revisarla." });
  }

  async function check() {
    if (busy.current || !recovery.current) return;
    busy.current = true; const operation = operationContext(), { subject, uncertain } = recovery.current;
    try { await recover(operation, subject, uncertain); } finally { busy.current = false; }
  }

  function review() {
    if (busy.current || mode !== "idle" || !eligible || !ready) return;
    setProposal(request); setConfirmed(null); setFeedback(null); setMode("reviewing");
  }

  async function save() {
    if (busy.current || mode !== "reviewing" || !reviewed) return;
    busy.current = true; setMode("saving"); setFeedback(null);
    const subject = proposal, operation = operationContext();
    try {
      const csrfToken = await getCsrf({ signal: operation.signal });
      if (!operation.current()) return;
      const result = await confirmMembershipRequest(subject, { csrfToken, signal: operation.signal });
      if (!operation.current()) return;
      setConfirmed({ result, subject }); setProposal(null); setMode("idle");
      client.setQueriesData({ queryKey: membershipRequestsKey(actor.id) }, data => data ? { ...data, items: data.items.filter(item => item.id !== result.requestId) } : data);
      invalidatePersonal(subject);
      void client.invalidateQueries({ queryKey: membershipRequestsKey(actor.id) });
    } catch (error) {
      if (!operation.current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, operation.session); return; }
      if (error.uncertain || [404, 409].includes(error.status)) {
        setFeedback({ kind: "error", text: error.status === 409 ? "La solicitud ha cambiado. Consultando el estado actual…" : "No se ha podido confirmar el resultado. Consultando el estado actual…" });
        await recover(operation, subject, error.uncertain);
      } else {
        setProposal(null); setMode("idle"); setFeedback({ kind: "error", text: error.status === 422
          ? "El servidor ha rechazado los datos. Revisa la solicitud antes de volver a confirmar."
          : "No se ha podido preparar la confirmación. Comprueba la conexión y revisa la solicitud antes de intentarlo." });
      }
    } finally { busy.current = false; }
  }

  function cancelReview() { setProposal(null); setMode("idle"); }

  if (!eligible && !feedback && !confirmed && mode === "idle") return null;
  const result = confirmed?.result;
  return <section className={`${admin.content} ${styles.confirmation}`} aria-label="Confirmación administrativa" aria-busy={mode === "saving" || mode === "checking"}>
    {feedback && <p ref={message} tabIndex={-1} role={feedback.kind === "error" ? "alert" : "status"} className={shared[feedback.kind === "notice" ? "confirmation" : "error"]}>{feedback.text}</p>}
    {eligible && <button hidden={mode !== "idle"} ref={reviewButton} type="button" className={shared.button} disabled={!ready || mode !== "idle"} onClick={review}>Revisar confirmación</button>}
    {(mode === "reviewing" || mode === "saving") && <AccountDialog eyebrow="Administración general" title="Confirmar solicitud de membresía" titleId="confirm-membership-title"
      opener={reviewButton} pending={mode === "saving"} onClose={cancelReview}>
      <div className={`${admin.content} ${styles.reviewContent}`}>
      <div>
        <strong>{proposal.applicant.name} {proposal.applicant.lastName}</strong>
        <p className={styles.meta}>{proposal.applicant.email} · Solicitud {proposal.id} · Versión {proposal.conditionsVersion}</p>
      </div>
      <dl className={styles.details}>
        <div><dt>Modalidad</dt><dd>{planLabels[proposal.plan]}</dd></div>
        <div><dt>Duración</dt><dd>{proposal.conditions.months} {proposal.conditions.months === 1 ? "mes" : "meses"}</dd></div>
        <div><dt>Tarifa total</dt><dd>{membershipMoney.format(Number(proposal.conditions.totalPriceEur))}</dd></div>
        <div><dt>Equivalente mensual</dt><dd>{membershipMoney.format(Number(proposal.conditions.monthlyPriceEur))}</dd></div>
        <div><dt>Estimación aceptada</dt><dd>{membershipMoney.format(Number(proposal.conditions.estimatedAmountEur))}</dd></div>
        <div><dt>Fecha de referencia</dt><dd>{formatMembershipDate(proposal.conditions.referenceDate)}</dd></div>
        <div><dt>Fin previsto (no incluido)</dt><dd>{formatMembershipDate(proposal.conditions.endDate)}</dd></div>
      </dl>
      <p>El servidor determinará el inicio efectivo, el importe definitivo y los créditos que correspondan. Confirma expresamente después de revisar estos datos.</p>
      {!reviewed && mode === "reviewing" && <p>Los datos han cambiado. Cancela esta revisión y consulta la solicitud actual.</p>}
      <div className={`${shared.actions} ${styles.reviewActions}`}>
        <button ref={confirmButton} type="button" className={shared.button} disabled={mode === "saving" || !reviewed} onClick={save}>Confirmar membresía</button>
      </div>
      </div>
    </AccountDialog>}
    {mode === "saving" && <p role="status">Confirmando la membresía…</p>}
    {mode === "checking" && <p role="status">Consultando solicitudes actuales…</p>}
    {mode === "blocked" && <>
      <p>Solicitud {proposal.id} · {proposal.applicant.name} {proposal.applicant.lastName} · Versión revisada {proposal.conditionsVersion}</p>
      <button type="button" className={shared.secondary} onClick={check}>Consultar estado de nuevo</button>
    </>}
    {confirmed && <section aria-labelledby="membership-confirmation-result">
      <h2 id="membership-confirmation-result" ref={resultHeading} tabIndex={-1} className={shared.subtitle}>Membresía confirmada</h2>
      <p>{confirmed.subject.applicant.name} {confirmed.subject.applicant.lastName} · {confirmed.subject.applicant.email}</p>
      <dl className={styles.details}>
        <div><dt>Solicitud confirmada</dt><dd>{result.requestId}</dd></div>
        <div><dt>Identificador de membresía</dt><dd>{result.membershipId}</dd></div>
        <div><dt>Identificador del periodo</dt><dd>{result.periodId}</dd></div>
        <div><dt>Modalidad confirmada</dt><dd>{planLabels[result.plan]}</dd></div>
        <div><dt>Inicio efectivo</dt><dd><time dateTime={result.startDate}>{formatMembershipDate(result.startDate)}</time></dd></div>
        <div><dt>Fin confirmado (no incluido)</dt><dd><time dateTime={result.endDate}>{formatMembershipDate(result.endDate)}</time></dd></div>
        <div><dt>Estimación aceptada</dt><dd>{membershipMoney.format(Number(confirmed.subject.conditions.estimatedAmountEur))}</dd></div>
        <div><dt>Importe definitivo confirmado</dt><dd>{membershipMoney.format(Number(result.confirmedAmountEur))}</dd></div>
        <div><dt>Créditos asignados por esta confirmación</dt><dd>{new Intl.NumberFormat("es-ES").format(result.creditsAssigned)}</dd></div>
      </dl>
    </section>}
  </section>;
}
