import { useEffect } from "react";
import { Link, useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { balanceOptions } from "../../credits.js";
import { membershipOptions, planLabels } from "../membership.js";
import styles from "./AccountSummaryPage.module.css";

const calendar = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" });

export default function AccountSummaryPage() {
  const user = useOutletContext(), client = useQueryClient();
  const balance = useQuery(balanceOptions(user.id));
  const membership = useQuery(membershipOptions(user.id));
  const session = client.getQueryData(sessionKey);
  const unauthorized = balance.error?.status === 401 || membership.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id) {
      void replaceSession(client, anonymousSession, { expected: session });
    }
  }, [unauthorized, session, user.id, client]);

  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  const confirmed = membership.data?.membership, pending = membership.data?.pendingRequest;
  return <section className={styles.welcome} aria-labelledby="account-welcome">
    <h2 id="account-welcome" className={styles.title}>Hola, {user.name}.</h2>
    <p>Has accedido a tu espacio personal.</p>
    <section className={styles.section} aria-labelledby="summary-membership">
      <h3 id="summary-membership" className={styles.subtitle}>Membresía</h3>
      {membership.isPending || membership.isFetching ? <p role="status">Cargando tu membresía…</p>
        : membership.isError ? <>
          <p role="alert">No se ha podido consultar tu membresía.</p>
          <button type="button" className={styles.retry} onClick={() => membership.refetch()}>Reintentar membresía</button>
        </> : <>
          {!confirmed ? <p>No tienes una membresía confirmada.</p>
            : confirmed.active ? <>
              <p>Membresía activa · Modalidad {planLabels[confirmed.currentPeriod.plan].toLowerCase()}</p>
              <p>Vencimiento (fin no incluido): <time dateTime={confirmed.latestPeriod.endDate}>
                {calendar.format(new Date(confirmed.latestPeriod.endDate + "T00:00:00Z"))}
              </time></p>
            </> : <p>Membresía expirada.</p>}
          {pending && <>
            <p>Solicitud pendiente · Modalidad {planLabels[pending.plan].toLowerCase()}. Pendiente de confirmación administrativa.</p>
            {pending.requiresAcceptance && <p>La solicitud necesita una nueva aceptación de condiciones.</p>}
          </>}
        </>}
      <Link className={styles.link} to="/cuenta/membresia">Consultar membresía y gestionar solicitudes</Link>
    </section>
    <section className={styles.section} aria-labelledby="summary-reservations">
      <h3 id="summary-reservations" className={styles.subtitle}>Reservas</h3>
      <Link className={styles.link} to="/cuenta/reservas">Consultar mis reservas</Link>
    </section>
    <section className={styles.section} aria-labelledby="summary-credits">
      <h3 id="summary-credits" className={styles.subtitle}>Créditos</h3>
      {balance.isPending || balance.isFetching ? <p role="status">Cargando tu saldo…</p>
        : balance.isError ? <>
          <p role="alert">No se ha podido consultar tu saldo.</p>
          <button type="button" className={styles.retry} onClick={() => balance.refetch()}>Reintentar saldo</button>
        </> : <p className={styles.balance}>Saldo disponible: {new Intl.NumberFormat("es-ES").format(balance.data.balance)} créditos</p>}
      <Link className={styles.link} to="/cuenta/creditos">Consultar historial de créditos</Link>
    </section>
  </section>;
}
