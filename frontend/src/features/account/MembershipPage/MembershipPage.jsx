import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { membershipOptions, plansOptions, quoteOptions, planLabels } from "../membership.js";
import styles from "./MembershipPage.module.css";
import MembershipRequest from "./MembershipRequest/MembershipRequest.jsx";

const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const calendar = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" });
const formatDate = date => calendar.format(new Date(date + "T00:00:00Z"));
const duration = months => `${months} ${months === 1 ? "mes" : "meses"}`;

export default function MembershipPage() {
  const user = useOutletContext(), client = useQueryClient();
  const [plan, setPlan] = useState("");
  const [locked, setLocked] = useState(false);
  const state = useQuery(membershipOptions(user.id)), plans = useQuery(plansOptions), quote = useQuery(quoteOptions(user.id, plan));
  const session = client.getQueryData(sessionKey), unauthorized = state.error?.status === 401 || quote.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id) void replaceSession(client, anonymousSession, { expected: session });
  }, [unauthorized, session, user.id, client]);

  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  const membership = state.data?.membership, pending = state.data?.pendingRequest;
  const period = membership?.currentPeriod ?? membership?.latestPeriod;
  return <section className={styles.panel} aria-labelledby="membership-title">
    <h2 id="membership-title" className={styles.title}>Membresía</h2>
    <p>Consulta tu situación y las condiciones de las modalidades disponibles.</p>
    <section className={styles.section} aria-labelledby="membership-state-title">
      <h3 id="membership-state-title" className={styles.subtitle}>Tu membresía</h3>
      {state.isPending || state.isFetching ? <p role="status">Cargando tu membresía…</p>
        : state.isError ? <>
          <p role="alert" className={styles.error}>No se ha podido consultar tu membresía.</p>
          <button type="button" className={styles.button} onClick={() => state.refetch()}>Reintentar membresía</button>
        </> : <>
          {!membership ? <p>No tienes una membresía confirmada.</p> : <>
            <h4 className={styles.status}>{membership.active ? "Membresía activa" : "Membresía expirada"}</h4>
            {!membership.active && <p>Último periodo confirmado</p>}
            <p>Modalidad {planLabels[period.plan].toLowerCase()}</p>
            <p>Desde <time dateTime={period.startDate}>{formatDate(period.startDate)}</time> hasta <time dateTime={period.endDate}>{formatDate(period.endDate)}</time> (fin no incluido).</p>
            {membership.active && membership.latestPeriod.id !== period.id && <div className={styles.renewal}>
              <h4 className={styles.status}>Renovación confirmada</h4>
              <p>Modalidad {planLabels[membership.latestPeriod.plan].toLowerCase()}</p>
              <p>Desde <time dateTime={membership.latestPeriod.startDate}>{formatDate(membership.latestPeriod.startDate)}</time> hasta <time dateTime={membership.latestPeriod.endDate}>{formatDate(membership.latestPeriod.endDate)}</time> (fin no incluido).</p>
            </div>}
          </>}
          <h3 className={styles.subtitle}>Solicitud pendiente</h3>
          {!pending ? <p>No tienes ninguna solicitud pendiente.</p> : <>
            <p>Modalidad {planLabels[pending.plan].toLowerCase()}</p>
            {pending.conditions.estimatedAmountEur !== null && <p>Importe de la solicitud: {money.format(Number(pending.conditions.estimatedAmountEur))}</p>}
            {pending.conditions.endDate !== null && <p>Fin previsto (no incluido): <time dateTime={pending.conditions.endDate}>{formatDate(pending.conditions.endDate)}</time></p>}
            <p className={pending.requiresAcceptance ? styles.notice : undefined}>{pending.requiresAcceptance
              ? "Esta solicitud necesita una nueva aceptación de condiciones antes de poder confirmarse."
              : "Pendiente de confirmación administrativa."}</p>
          </>}
        </>}
    </section>
    <section className={styles.section} aria-labelledby="membership-plans-title">
      <h3 id="membership-plans-title" className={styles.subtitle}>Modalidades de membresía</h3>
      {plans.isPending || plans.isFetching ? <p role="status">Cargando las modalidades…</p>
        : plans.isError ? <>
          <p role="alert" className={styles.error}>No se han podido consultar las modalidades.</p>
          <button type="button" className={styles.button} onClick={() => plans.refetch()}>Reintentar modalidades</button>
        </> : <div className={styles.field}>
          <label htmlFor="membership-plan">Selecciona una modalidad</label>
          <select id="membership-plan" value={plan} disabled={locked} onChange={event => setPlan(event.target.value)}>
            <option value="">Selecciona una modalidad</option>
            {plans.data.items.map(item => <option key={item.code} value={item.code}>
              {planLabels[item.code]} · {duration(item.months)} · {money.format(Number(item.totalPriceEur))}
            </option>)}
          </select>
        </div>}
    </section>
    <section className={styles.section} aria-labelledby="membership-quote-title" aria-busy={Boolean(plan) && quote.isFetching}>
      <h3 id="membership-quote-title" className={styles.subtitle}>Condiciones informativas</h3>
      {!plan ? <p>Selecciona una modalidad para consultar la estimación.</p>
        : quote.isPending || quote.isFetching ? <p role="status">Calculando las condiciones…</p>
          : quote.isError ? <>
            <p role="alert" className={styles.error}>No se han podido consultar las condiciones.</p>
            <button type="button" className={styles.button} onClick={() => quote.refetch()}>Reintentar condiciones</button>
          </> : <>
            <dl className={styles.details}>
              <div><dt>Modalidad</dt><dd>{planLabels[quote.data.plan]}</dd></div>
              <div><dt>Duración</dt><dd>{duration(quote.data.months)}</dd></div>
              <div><dt>Tarifa total</dt><dd>{money.format(Number(quote.data.totalPriceEur))}</dd></div>
              <div><dt>Equivalente mensual</dt><dd>{money.format(Number(quote.data.monthlyPriceEur))}</dd></div>
              <div><dt>Fecha de referencia</dt><dd><time dateTime={quote.data.referenceDate}>{formatDate(quote.data.referenceDate)}</time></dd></div>
              <div><dt>Fin previsto (no incluido)</dt><dd><time dateTime={quote.data.endDate}>{formatDate(quote.data.endDate)}</time></dd></div>
              <div><dt>Importe estimado</dt><dd className={styles.amount}>{money.format(Number(quote.data.estimatedAmountEur))}</dd></div>
            </dl>
            <p id="membership-conditions-note" className={styles.hint}>Importes informativos. El importe y la vigencia definitivos dependen de la confirmación administrativa.</p>
          </>}
      {plan && <MembershipRequest key={plan} user={user} state={state} quote={quote} onLockChange={setLocked} />}
    </section>
  </section>;
}
