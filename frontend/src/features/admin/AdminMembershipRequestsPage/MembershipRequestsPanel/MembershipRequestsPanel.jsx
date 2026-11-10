import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "../../../auth/session.js";
import { planLabels, membershipMoney, formatMembershipDate } from "../../../membership.js";
import { listOptions } from "../requests.js";
import shared from "../../../workspace.module.css";
import styles from "./MembershipRequestsPanel.module.css";
import MembershipConfirmation from "./MembershipConfirmation/MembershipConfirmation.jsx";

const instant = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Madrid" });
const date = value => value === null ? "No informada" : <time dateTime={value}>{formatMembershipDate(value)}</time>;
const time = value => value === null ? "No registrada" : <time dateTime={value}>{instant.format(new Date(value))}</time>;
const price = value => value === null ? "No informado" : membershipMoney.format(Number(value));

export default function MembershipRequestsPanel({ actor, onAccessError }) {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const [locked, setLocked] = useState(false);
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  const query = useQuery(listOptions(actor.id, page));
  const reviewHeading = useRef(null);
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, source, onAccessError]);
  const request = query.isSuccess && !query.isFetching ? query.data.items.find(item => item.id === selected) : null;
  useEffect(() => { if (request) reviewHeading.current?.focus(); }, [request]);
  const membership = request?.membership, period = membership?.currentPeriod ?? membership?.latestPeriod;
  if ([401, 403].includes(query.error?.status)) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.stack}>
    <section className={shared.panel} aria-labelledby="membership-requests-list" aria-busy={query.isFetching}>
      <h2 id="membership-requests-list" className={shared.subtitle}>Solicitudes pendientes</h2>
      <p>Revisión de altas y renovaciones pendientes.</p>
      {query.isPending || query.isFetching ? <p role="status">Cargando solicitudes…</p>
        : query.isError ? <><p role="alert" className={shared.error}>No se han podido consultar las solicitudes.</p>
          <button className={shared.secondary} type="button" disabled={locked} onClick={() => query.refetch()}>Reintentar solicitudes</button></>
          : <>
            {!query.data.items.length ? <p>No hay solicitudes pendientes en esta página.</p> : <ul className={styles.list}>
              {query.data.items.map(item => <li key={item.id} className={styles.row}>
                <div><h3 className={styles.name}>{item.applicant.name} {item.applicant.lastName}</h3><p>{item.applicant.email}</p></div>
                <div><p>{item.membership === null ? "Primera activación" : "Renovación"} · {planLabels[item.plan]}</p>
                  <p>{time(item.requestedAt)}</p><p>{item.requiresAcceptance ? "Necesita nueva aceptación" : "Pendiente de confirmación"}</p></div>
                <button className={shared.secondary} type="button" disabled={locked} aria-pressed={selected === item.id}
                  aria-label={`Revisar solicitud de ${item.applicant.name} ${item.applicant.lastName}`} onClick={() => setSelected(item.id)}>Revisar solicitud</button>
              </li>)}
            </ul>}
            <nav className={shared.actions} aria-label="Paginación de solicitudes">
              <button className={shared.secondary} type="button" disabled={locked || page === 1} onClick={() => { setPage(page - 1); setSelected(null); }}>Anterior</button>
              <span>Página {page}</span>
              <button className={shared.secondary} type="button" disabled={locked || !query.data.pagination.hasNextPage} onClick={() => { setPage(page + 1); setSelected(null); }}>Siguiente</button>
            </nav>
          </>}
    </section>
    <section className={shared.panel} aria-labelledby="membership-request-review">
      <h2 id="membership-request-review" ref={reviewHeading} tabIndex={-1} className={shared.subtitle}>Revisión de la solicitud</h2>
      {!request ? <p>Selecciona una solicitud del listado para revisar sus datos.</p> : <>
        <h3 className={styles.sectionTitle}>Solicitante y solicitud</h3>
        <dl className={styles.details}>
          <div><dt>Nombre</dt><dd>{request.applicant.name} {request.applicant.lastName}</dd></div>
          <div><dt>Identificador del usuario</dt><dd>{request.applicant.id}</dd></div>
          <div><dt>Correo electrónico</dt><dd>{request.applicant.email}</dd></div>
          <div><dt>Identificador de la solicitud</dt><dd>{request.id}</dd></div>
          <div><dt>Modalidad solicitada</dt><dd>{planLabels[request.plan]}</dd></div>
          <div><dt>Fecha de solicitud</dt><dd>{time(request.requestedAt)}</dd></div>
          <div><dt>Versión de condiciones</dt><dd>{request.conditionsVersion}</dd></div>
          <div><dt>Versión aceptada</dt><dd>{request.acceptedVersion ?? "No aceptada"}</dd></div>
          <div><dt>Última actualización de condiciones</dt><dd>{time(request.conditionsUpdatedAt)}</dd></div>
          <div><dt>Fecha de aceptación</dt><dd>{time(request.acceptedAt)}</dd></div>
        </dl>
        <p className={request.requiresAcceptance ? shared.confirmation : undefined}>{request.requiresAcceptance
          ? "Esta solicitud necesita una nueva aceptación de condiciones por el usuario antes de poder confirmarse."
          : "Condiciones aceptadas. Solicitud pendiente de confirmación administrativa."}</p>
        <h3 className={styles.sectionTitle}>Condiciones registradas</h3>
        <dl className={styles.details}>
          <div><dt>Duración</dt><dd>{request.conditions.months} {request.conditions.months === 1 ? "mes" : "meses"}</dd></div>
          <div><dt>Tarifa total</dt><dd>{price(request.conditions.totalPriceEur)}</dd></div>
          <div><dt>Equivalente mensual</dt><dd>{price(request.conditions.monthlyPriceEur)}</dd></div>
          <div><dt>Importe estimado</dt><dd>{price(request.conditions.estimatedAmountEur)}</dd></div>
          <div><dt>Fecha de referencia</dt><dd>{date(request.conditions.referenceDate)}</dd></div>
          <div><dt>Fin previsto (no incluido)</dt><dd>{date(request.conditions.endDate)}</dd></div>
        </dl>
        <p>Estas condiciones no equivalen a una membresía confirmada. El importe definitivo y el inicio efectivo se determinan al confirmar.</p>
        <h3 className={styles.sectionTitle}>Membresía confirmada</h3>
        {!membership ? <p>Sin membresía confirmada.</p> : <>
          <p>{membership.active ? "Membresía activa" : "Membresía expirada"}</p>
          <p>{membership.active ? "Periodo vigente" : "Último periodo confirmado"} · {planLabels[period.plan]}</p>
          <p>Desde {date(period.startDate)} hasta {date(period.endDate)} (fin no incluido).</p>
          {membership.active && membership.latestPeriod.id !== period.id && <>
            <h4 className={styles.sectionTitle}>Renovación futura confirmada</h4>
            <p>{planLabels[membership.latestPeriod.plan]} · Desde {date(membership.latestPeriod.startDate)} hasta {date(membership.latestPeriod.endDate)} (fin no incluido).</p>
          </>}
        </>}
      </>}
    </section>
    <MembershipConfirmation actor={actor} request={request} query={query} page={page} onAccessError={onAccessError} onLockChange={setLocked} />
  </div>;
}
