import { useEffect, useRef, useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthRequestError, getCsrf } from "../../../../auth/auth.js";
import { sessionKey } from "../../../../auth/session.js";
import { promotionalCreditsKey } from "../../../../credits.js";
import { recipientOptions, sendTransfer } from "../../transfers.js";
import AccountDialog from "../../../../account/AccountDialog.jsx";
import shared from "../../../../workspace.module.css";
import styles from "../../PromotionalCreditsPage.module.css";

export default function TransferForm({ actor, establishmentId, ready, balance, onAccessError, onConfirmed }) {
  const client = useQueryClient(), controller = useRef(null), busy = useRef(false), message = useRef(null), confirmButton = useRef(null), reviewButton = useRef(null);
  const [email, setEmail] = useState(""), [searchedEmail, setSearchedEmail] = useState("");
  const [amount, setAmount] = useState(""), [concept, setConcept] = useState("");
  const [localMode, setMode] = useState("editing"), [localIntent, setIntent] = useState(null), [feedback, setFeedback] = useState(null);
  const mutationKey = [...promotionalCreditsKey(actor.id, establishmentId), "transfer"];
  const latest = useMutationState({ filters: { mutationKey, exact: true }, select: mutation => ({
    status: mutation.state.status, proposal: mutation.state.variables?.proposal, uncertain: mutation.state.error?.uncertain,
  }) }).at(-1);
  const unresolved = latest?.status === "pending" || latest?.uncertain ? latest.proposal : null;
  const intent = localIntent ?? unresolved;
  const mode = localMode === "editing" && unresolved ? latest.status === "pending" ? "saving" : "uncertain" : localMode;
  const mutation = useMutation({ mutationKey, meta: { private: true }, gcTime: Infinity, retry: false,
    // Keep only the unresolved intention in the existing private mutation cache, including
    // across SPA navigation. Session replacement clears this cache with the other private data.
    mutationFn: async ({ proposal, signal, source, recovering }) => {
      let submitted = false;
      try {
        const csrfToken = await getCsrf({ signal });
        signal.throwIfAborted();
        if (client.getQueryData(sessionKey) !== source) throw new DOMException("Session changed", "AbortError");
        submitted = true;
        return await sendTransfer(establishmentId, proposal.body, { signal, csrfToken });
      } catch (error) {
        if (recovering || (submitted && error.name === "AbortError")) throw new AuthRequestError(error.status, { uncertain: true });
        throw error;
      }
    },
  });
  const lookup = useQuery(recipientOptions(actor.id, establishmentId, searchedEmail));
  const recipient = lookup.isSuccess && !lookup.isFetching && searchedEmail ? lookup.data : null;
  const session = client.getQueryData(sessionKey), accessStatus = lookup.error?.status;
  useEffect(() => { if ([401, 403].includes(accessStatus)) void onAccessError(accessStatus, session); }, [accessStatus, session, onAccessError]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (feedback) message.current?.focus(); }, [feedback]);
  useEffect(() => { if (mode === "reviewing") confirmButton.current?.focus(); }, [mode]);
  useEffect(() => {
    if (!["saving", "uncertain"].includes(mode)) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [mode]);
  function find(event) {
    event.preventDefault();
    if (mode !== "editing" || lookup.isFetching) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim())) { setFeedback("Introduce un correo electrónico completo y válido."); return; }
    setFeedback(null);
    if (searchedEmail === email.trim()) void lookup.refetch(); else setSearchedEmail(email.trim());
  }
  function review(event) {
    event.preventDefault();
    if (mode !== "editing" || !recipient || !ready) return;
    if (!/^\d+$/u.test(amount) || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0 || Number(amount) > 2147483647 || !concept.trim() || concept.includes("\0")) {
      setFeedback("Introduce una cantidad entera positiva y un concepto obligatorio."); return;
    }
    try {
      setIntent({ recipient: { ...recipient }, balanceBefore: balance, body: { transferOperationId: crypto.randomUUID(), recipientId: recipient.id, amount: Number(amount), concept } });
      setFeedback(null); setMode("reviewing");
    } catch { setFeedback("No se ha podido preparar la transferencia. Comprueba que accedes mediante una conexión segura."); }
  }
  async function send() {
    if (busy.current || !intent || !["reviewing", "uncertain"].includes(mode)) return;
    const recovering = mode === "uncertain", proposal = intent;
    busy.current = true; setMode("saving"); setFeedback(null);
    const request = new AbortController(); controller.current = request;
    const source = client.getQueryData(sessionKey);
    const current = () => !request.signal.aborted && client.getQueryData(sessionKey) === source && source?.authenticated &&
      source.user.id === actor.id && source.user.managedEstablishmentId === establishmentId;
    const forget = () => client.getMutationCache().findAll({ mutationKey, exact: true }).forEach(entry => client.getMutationCache().remove(entry));
    try {
      const confirmed = await mutation.mutateAsync({ proposal, signal: request.signal, source, recovering });
      if (!current()) return;
      forget();
      onConfirmed(confirmed);
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, source); return; }
      if (recovering || error.uncertain) {
        setMode("uncertain"); setFeedback(error.status === 409
          ? "El servidor comunica un conflicto. El resultado sigue sin confirmarse; conserva esta intención y revisa el saldo y el historial."
          : "No se ha podido confirmar el resultado. No prepares otra transferencia hasta recuperar esta misma operación.");
      } else if (!error.status) {
        forget();
        setMode("reviewing"); setFeedback("No se ha podido preparar el envío. Revisa la conexión y confirma de nuevo.");
      } else {
        forget();
        setMode("editing"); setIntent(null); setFeedback(error.status === 409
          ? "El saldo es insuficiente o existe un conflicto. Actualiza el saldo y revisa los datos antes de preparar otra transferencia."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revisa beneficiario, cantidad y concepto."
            : "No se ha podido realizar la transferencia. Revisa los datos antes de volver a intentarlo.");
      }
    } finally { busy.current = false; }
  }
  if ([401, 403].includes(accessStatus)) return <p role="status">Actualizando el acceso…</p>;
  return <section className={styles.transferPanel} aria-label="Recompensa promocional" aria-busy={mode === "saving"}>
    <p className={styles.transferBalance}>Saldo promocional disponible: <strong>{balance == null ? "No disponible" : `${new Intl.NumberFormat("es-ES").format(balance)} créditos`}</strong></p>
    {feedback && mode === "editing" && <p ref={message} tabIndex={-1} role="alert" className={styles.error}>{feedback}</p>}
    <form noValidate onSubmit={find} className={styles.identifyForm}>
      <div className={shared.field}><label htmlFor="recipient-email">Correo electrónico exacto del beneficiario</label>
        <input id="recipient-email" type="email" autoComplete="off" required value={email} onChange={event => { setEmail(event.target.value); setSearchedEmail(""); }} /></div>
      <button type="submit" className={styles.secondary} disabled={lookup.isFetching || mode !== "editing"}>Identificar</button>
    </form>
    {lookup.isFetching && <p role="status">Identificando al beneficiario…</p>}
    {searchedEmail && lookup.isError && <p role="alert" className={styles.error}>{lookup.error.status === 429
      ? "Has alcanzado el límite de consultas. Espera antes de volver a identificar un beneficiario."
      : lookup.error.status === 404 ? "No se ha encontrado un beneficiario con ese correo exacto."
        : "No se ha podido identificar al beneficiario. Puedes solicitar la consulta de nuevo."}</p>}
    {recipient && <p role="status" className={styles.recipient}>Beneficiario identificado: {recipient.name} {recipient.lastName} · ID {recipient.id}</p>}
    <form noValidate onSubmit={review} className={styles.transferForm}>
      <div className={`${shared.field} ${styles.amount}`}><label htmlFor="transfer-amount">Cantidad de créditos</label>
        <input id="transfer-amount" inputMode="numeric" required value={amount} onChange={event => setAmount(event.target.value)} /></div>
      <div className={shared.field}><label htmlFor="transfer-concept">Concepto de la recompensa</label>
        <textarea id="transfer-concept" rows="2" required value={concept} onChange={event => setConcept(event.target.value)} /></div>
      <div className={styles.transferActions}><button ref={reviewButton} type="submit" className={styles.button} disabled={!recipient || !ready || mode !== "editing"}>Transferir</button></div>
    </form>
    {intent && ["reviewing", "saving", "uncertain"].includes(mode) && <AccountDialog eyebrow="Gestión de establecimientos" title="Confirmar transferencia" titleId="confirm-transfer-title" opener={reviewButton}
      pending={["saving", "uncertain"].includes(mode)} onClose={() => { setIntent(null); setMode("editing"); setFeedback(null); }}>
      <dl className={styles.transferFacts}>
        <div><dt>Beneficiario</dt><dd>{intent.recipient.name} {intent.recipient.lastName} · ID {intent.body.recipientId}</dd></div>
        <div><dt>Cantidad</dt><dd>{intent.body.amount} créditos</dd></div>
        <div><dt>Concepto</dt><dd>{intent.body.concept}</dd></div>
        <div><dt>Saldo disponible</dt><dd>{intent.balanceBefore == null ? "No disponible" : `${intent.balanceBefore} créditos`}</dd></div>
        <div><dt>Saldo resultante estimado</dt><dd>{intent.balanceBefore == null ? "No disponible" : `${intent.balanceBefore - intent.body.amount} créditos`}</dd></div>
      </dl>
      {feedback && <p ref={message} tabIndex={-1} role="alert" className={styles.error}>{feedback}</p>}
      {mode === "reviewing" && <div className={styles.transferActions}>
        <button type="button" className={styles.secondary} onClick={() => { setIntent(null); setMode("editing"); setFeedback(null); }}>Volver</button>
        <button ref={confirmButton} type="button" className={styles.button} onClick={send} disabled={!ready}>Confirmar</button>
      </div>}
      {mode === "uncertain" && <>
        {!feedback && <p role="alert" className={styles.error}>Hay una transferencia cuyo resultado no se ha confirmado. Recupera esta operación antes de preparar otra.</p>}
        <p>Recuperar enviará los mismos datos y el identificador original. El servidor realizará la transferencia o reconocerá la ya confirmada. No abandones esta página hasta resolver el resultado.</p>
        <button type="button" className={styles.button} onClick={send}>Recuperar esta transferencia</button>
      </>}
      {mode === "saving" && <p role="status">Comprobando y enviando la transferencia…</p>}
    </AccountDialog>}
  </section>;
}
