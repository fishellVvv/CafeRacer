import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { balanceOptions } from "../../credits.js";
import { membershipOptions, planLabels, formatCoverageEnd } from "../membership.js";
import styles from "./AccountSummaryPage.module.css";
import { upcomingReservationsOptions } from "./upcomingReservations.js";

const date = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" });
const clock = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
const reservationTypes = { parking: "Aparcamiento", event: "Evento", ride: "Salida organizada" };

export default function AccountSummaryPage() {
  const user = useOutletContext(), client = useQueryClient();
  const balance = useQuery(balanceOptions(user.id));
  const membership = useQuery(membershipOptions(user.id));
  const reservations = useQuery(upcomingReservationsOptions(user.id));
  const [now, setNow] = useState(() => Date.now());
  const currentTime = Math.max(now, reservations.dataUpdatedAt);
  const upcoming = (reservations.data ?? []).filter(item => item.status === "confirmed" && Date.parse(item.startsAt) > currentTime)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const nextStart = upcoming[0]?.startsAt;
  useEffect(() => {
    if (!nextStart) return;
    const delay = Math.min(Math.max(1, Date.parse(nextStart) - currentTime + 1), 2147483647);
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [nextStart, currentTime]);
  const session = client.getQueryData(sessionKey);
  const unauthorized = balance.error?.status === 401 || membership.error?.status === 401 || reservations.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id) {
      void replaceSession(client, anonymousSession, { expected: session });
    }
  }, [unauthorized, session, user.id, client]);

  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  const confirmed = membership.data?.membership, pending = membership.data?.pendingRequest;
  const coverageEnd = confirmed?.active ? formatCoverageEnd(confirmed.latestPeriod.endDate) : null;
  return <section className={styles.welcome} aria-label="Resumen de Mi cuenta">
    <div className={styles.summaryGrid}>
      <section className={styles.summaryCard} aria-labelledby="summary-membership">
        <h3 id="summary-membership" className={styles.cardLabel}>Membresía</h3>
        {membership.isPending || membership.isFetching ? <p role="status">Cargando tu membresía…</p>
          : membership.isError ? <>
            <p role="alert">No se ha podido consultar tu membresía.</p>
            <button type="button" className={styles.retry} onClick={() => membership.refetch()}>Reintentar membresía</button>
          </> : <>
            {!confirmed ? <p>No tienes una membresía confirmada.</p>
              : confirmed.active ? <>
                <p className={styles.cardValue}>Activa <span className={styles.cardDetail}>hasta <time dateTime={coverageEnd.iso}>
                  {coverageEnd.text}
                </time></span></p>
              </> : <p className={styles.cardValue}>Membresía expirada.</p>}
            {pending && <>
              <p>Solicitud pendiente · Modalidad {planLabels[pending.plan].toLowerCase()}. Pendiente de confirmación administrativa.</p>
              {pending.requiresAcceptance && <p>La solicitud necesita una nueva aceptación de condiciones.</p>}
            </>}
          </>}
        <Link className={styles.link} to="/cuenta/membresia">Ver membresía <span aria-hidden="true">→</span></Link>
      </section>
      <section className={styles.summaryCard} aria-labelledby="summary-credits">
        <h3 id="summary-credits" className={styles.cardLabel}>Saldo de créditos</h3>
        {balance.isPending || balance.isFetching ? <p role="status">Cargando tu saldo…</p>
          : balance.isError ? <>
            <p role="alert">No se ha podido consultar tu saldo.</p>
            <button type="button" className={styles.retry} onClick={() => balance.refetch()}>Reintentar saldo</button>
          </> : <p className={styles.cardValue}>{new Intl.NumberFormat("es-ES").format(balance.data.balance)} <span className={styles.cardDetail}>créditos</span></p>}
        <Link className={styles.link} to="/cuenta/creditos">Ver movimientos <span aria-hidden="true">→</span></Link>
      </section>
    </div>
    <section className={styles.section} aria-labelledby="summary-reservations">
      <h3 id="summary-reservations" className={styles.subtitle}>Próximas reservas</h3>
      {reservations.isPending || reservations.isFetching ? <p role="status">Cargando tus próximas reservas…</p>
        : reservations.isError ? <><p role="alert">No se han podido consultar tus próximas reservas.</p>
          <button type="button" className={styles.retry} onClick={() => reservations.refetch()}>Reintentar reservas</button></>
          : upcoming.length === 0 ? <p>No tienes próximas reservas confirmadas.</p>
            : <ul className={styles.reservationList} aria-label="Próximas reservas confirmadas">{upcoming.slice(0, 3).map(item => <li key={item.id} className={styles.reservation}>
              <span>{item.resourceTitle ?? reservationTypes[item.resourceType]}</span>
              <span><time dateTime={item.startsAt}>{date.format(new Date(item.startsAt))} · {clock.format(new Date(item.startsAt))}</time>–<time dateTime={item.endsAt}>{date.format(new Date(item.startsAt)) !== date.format(new Date(item.endsAt)) && `${date.format(new Date(item.endsAt))} · `}{clock.format(new Date(item.endsAt))}</time></span>
              <span className={styles.reservationStatus}>Confirmada</span>
              <time dateTime={item.startsAt}>{date.format(new Date(item.startsAt))}</time>
            </li>)}</ul>}
      <Link className={styles.link} to="/cuenta/reservas">Mis reservas <span aria-hidden="true">→</span></Link>
    </section>
  </section>;
}
