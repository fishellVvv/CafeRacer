import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { membershipOptions, plansOptions, quoteOptions, planLabels, membershipMoney as money, formatMembershipDate as formatDate, formatCoverageEnd } from "../membership.js";
import AccountDialog from "../AccountDialog.jsx";
import styles from "./MembershipPage.module.css";
import MembershipRequest from "./MembershipRequest/MembershipRequest.jsx";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";
import layout from "../actionLayout.module.css";

const duration = months => `${months} ${months === 1 ? "mes" : "meses"}`;
function CoverageDate({ value }) {
  const date = formatCoverageEnd(value);
  return <time dateTime={date.iso}>{date.text}</time>;
}

export default function MembershipPage() {
  const user = useOutletContext(), client = useQueryClient();
  const [plan, setPlan] = useState(""), [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const opener = useRef(null), notify = useNotification();
  const state = useQuery(membershipOptions(user.id)), plans = useQuery(plansOptions), quote = useQuery(quoteOptions(user.id, plan));
  const session = client.getQueryData(sessionKey), unauthorized = state.error?.status === 401 || quote.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id) void replaceSession(client, anonymousSession, { expected: session });
  }, [unauthorized, session, user.id, client]);

  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  const membership = state.data?.membership, pending = state.data?.pendingRequest;
  const action = !membership ? "Solicitar membresía" : membership.active ? "Ampliar membresía" : "Renovar membresía";
  const submitLabel = !membership ? "Solicitar membresía" : membership.active ? "Solicitar ampliación" : "Solicitar renovación";
  const openRequest = event => { opener.current = event.currentTarget; setPlan(pending?.plan ?? ""); setOpen(true); };
  const close = () => { if (!locked) { setOpen(false); setPlan(""); } };
  const success = text => { setOpen(false); setPlan(""); notify({ type: "success", message: text }); };
  return <div className={styles.panel}>
    {state.isPending || state.isFetching ? <p role="status">Cargando tu membresía…</p>
      : state.isError ? <>
        <p role="alert" className={styles.error}>No se ha podido consultar tu membresía.</p>
        <button type="button" className={styles.button} onClick={() => state.refetch()}>Reintentar membresía</button>
      </> : <div className={styles.cards}>
        <section className={styles.membership} aria-label="Cobertura de membresía">
          <div className={layout.row}><div className={layout.body}>
          {!membership ? <p className={styles.empty}>No tienes una membresía confirmada.</p> : <>
            <div className={styles.membershipHeading}>
            <p className={styles.membershipStatus}>{membership.active ? "Activa" : "Expirada"}</p>
            {membership.active && <p className={styles.hint}>Modalidad actual {planLabels[membership.currentPeriod.plan].toLowerCase()} · desde {formatDate(membership.currentPeriod.startDate)}.</p>}
            </div>
            <p className={styles.hint}>{membership.active ? "Tienes cobertura hasta el" : "Tu última cobertura finalizó el"}</p>
            <p className={styles.date}><CoverageDate value={membership.latestPeriod.endDate} /></p>
          </>}
          </div>
          {!pending && <button type="button" className={`${styles.button} ${layout.action}`} onClick={openRequest}>{membership?.active ? "Ampliar" : action}</button>}
          </div>
        </section>
        {pending && <section className={styles.section} aria-labelledby="membership-pending-title">
          <h2 id="membership-pending-title" className={styles.label}>Solicitud de membresía</h2>
          <p className={styles.status}>Pendiente de confirmación</p>
          <div className={layout.row}><div className={layout.body}>
          <div className={styles.pendingDetails}>
            <p>Duración solicitada: {duration(pending.conditions.months)}</p>
            {pending.conditions.endDate !== null && <p>Vencimiento estimado: <CoverageDate value={pending.conditions.endDate} /></p>}
            {pending.conditions.estimatedAmountEur !== null && <p>Importe estimado: {money.format(Number(pending.conditions.estimatedAmountEur))}</p>}
          </div>
          <p className={pending.requiresAcceptance ? styles.notice : styles.hint}>{pending.requiresAcceptance
            ? "Esta solicitud necesita una nueva aceptación de condiciones antes de poder confirmarse."
            : "La solicitud está pendiente de confirmación administrativa y no modifica la cobertura confirmada."}</p>
          </div><button type="button" className={`${styles.button} ${layout.action}`} onClick={openRequest}>Modificar</button></div>
        </section>}
      </div>}
    {open && <AccountDialog title={pending ? "Modificar solicitud" : action} titleId="membership-dialog-title" opener={opener} pending={locked} onClose={close}>
      {pending?.requiresAcceptance && <p className={styles.notice}>Esta solicitud necesita una nueva aceptación de condiciones antes de poder confirmarse.</p>}
      <fieldset className={styles.plans} disabled={locked}>
        <legend>Selecciona una duración</legend>
        {plans.isPending || plans.isFetching ? <p role="status">Cargando las modalidades…</p>
          : plans.isError ? <><p role="alert" className={styles.error}>No se han podido consultar las modalidades.</p>
            <button type="button" className={styles.button} onClick={() => plans.refetch()}>Reintentar modalidades</button></>
            : <div className={styles.planGrid}>{plans.data.items.map(item => <label key={item.code} className={styles.plan}>
              <input type="radio" name="membership-plan" value={item.code} checked={plan === item.code} onChange={() => setPlan(item.code)} />
              <span>{duration(item.months)}</span>{" "}<strong>{money.format(Number(item.totalPriceEur))}</strong>
            </label>)}</div>}
      </fieldset>
      <section className={styles.quote} aria-labelledby="membership-quote-title" aria-busy={Boolean(plan) && quote.isFetching}>
        <h3 id="membership-quote-title" className={styles.subtitle}>Condiciones estimadas</h3>
        {!plan ? <p>Selecciona una duración para consultar la estimación.</p>
          : quote.isPending || quote.isFetching ? <p role="status">Calculando las condiciones…</p>
            : quote.isError ? <><p role="alert" className={styles.error}>No se han podido consultar las condiciones.</p>
              <button type="button" className={styles.button} onClick={() => quote.refetch()}>Reintentar condiciones</button></>
              : <><dl className={styles.details}>
                <div><dt>Fecha actual de vencimiento</dt><dd>{membership?.active ? <CoverageDate value={membership.latestPeriod.endDate} /> : "Sin cobertura vigente"}</dd></div>
                <div><dt>Importe estimado</dt><dd className={styles.amount}>{money.format(Number(quote.data.estimatedAmountEur))}</dd></div>
                <div><dt>Vencimiento estimado</dt><dd><CoverageDate value={quote.data.endDate} /></dd></div>
                <div><dt>Tarifa total</dt><dd>{money.format(Number(quote.data.totalPriceEur))}</dd></div>
                <div><dt>Equivalente mensual</dt><dd>{money.format(Number(quote.data.monthlyPriceEur))}</dd></div>
              </dl></>}
        {plan && <MembershipRequest key={plan} user={user} state={state} quote={quote} onLockChange={setLocked} onSuccess={success} actionLabel={submitLabel} />}
      </section>
    </AccountDialog>}
  </div>;
}
