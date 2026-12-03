import AccountDialog from "../../../account/AccountDialog.jsx";
import ActivityPagination from "../../../management/ActivityPagination.jsx";
import workbench from "../../../management/workbench.module.css";
import admin from "../../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "../../../auth/session.js";
import { planLabels, membershipMoney } from "../../../membership.js";
import { listOptions } from "../requests.js";
import shared from "../../../workspace.module.css";
import styles from "./MembershipRequestsPanel.module.css";
import MembershipConfirmation from "./MembershipConfirmation/MembershipConfirmation.jsx";

const instant = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Madrid" });
const date = value => value === null ? "No informada" : <time dateTime={value}>{value.split("-").reverse().join("/")}</time>;
const time = value => value === null ? "No registrada" : <time dateTime={value}>{instant.format(new Date(value))}</time>;
const price = value => value === null ? "No informado" : membershipMoney.format(Number(value));

export default function MembershipRequestsPanel({ actor, onAccessError }) {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const [locked, setLocked] = useState(false);
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  const query = useQuery(listOptions(actor.id, page));
  const opener = useRef(null), listHeading = useRef(null);
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, source, onAccessError]);
  const request = query.isSuccess && !query.isFetching ? query.data.items.find(item => item.id === selected) : null;
  const membership = request?.membership, period = membership?.currentPeriod ?? membership?.latestPeriod;
  if ([401, 403].includes(query.error?.status)) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.stack}>
    <section className={`${workbench.panel} ${styles.listSection}`} aria-labelledby="membership-requests-list" aria-busy={query.isFetching}>
      <h2 ref={listHeading} tabIndex={-1} id="membership-requests-list" className={styles.listTitle}>Solicitudes pendientes</h2>
      {query.isPending || query.isFetching ? <p role="status">Cargando solicitudes…</p>
        : query.isError ? <><p role="alert" className={shared.error}>No se han podido consultar las solicitudes.</p>
          <button className={shared.secondary} type="button" disabled={locked} onClick={() => query.refetch()}>Reintentar solicitudes</button></>
          : <>
            {!query.data.items.length ? <p>No hay solicitudes pendientes en esta página.</p> : <ul className={`${admin.list} ${styles.requestList}`}>
              {query.data.items.map(item => <li key={item.id}>
                <button className={`${admin.row} ${styles.requestRow}`} type="button" disabled={locked}
                  aria-label={"Revisar solicitud de " + item.applicant.name + " " + item.applicant.lastName}
                  onClick={event => { opener.current = event.currentTarget; setSelected(item.id); }}>
                  <span className={styles.applicant}><strong>{item.applicant.name} {item.applicant.lastName}</strong><span>{item.applicant.email}</span></span>
                  <span>{item.membership === null ? "Primera activación" : "Renovación"} · {planLabels[item.plan]}</span><span>{time(item.requestedAt)}</span>
                  <span className={item.requiresAcceptance ? styles.warning : styles.success}>{item.requiresAcceptance ? "Necesita nueva aceptación" : "Pendiente de confirmación"}</span>
                </button>
              </li>)}
            </ul>}
            <ActivityPagination page={page} query={query} disabled={locked} label="Paginación de solicitudes" onChange={setPage} />
          </>}
    </section>
    {selected && <AccountDialog eyebrow="Administración general" title={request ? `${request.applicant.name} ${request.applicant.lastName}` : "Revisión de la solicitud"} titleId="membership-request-review"
      opener={opener} fallbackFocus={listHeading} pending={locked} onClose={() => setSelected(null)} wide>
      <div className={admin.content}>
      {!request ? <p>{query.isFetching ? "Actualizando la solicitud…" : "La solicitud ya no figura en esta página."}</p> : <>
        <p className={styles.meta}>Usuario {request.applicant.id} · Solicitud {request.id}</p>
        <p className={request.requiresAcceptance ? styles.warning : styles.success}>{request.requiresAcceptance ? "Esta solicitud necesita una nueva aceptación de condiciones por el usuario antes de poder confirmarse." : "Condiciones aceptadas. Solicitud pendiente de confirmación administrativa."}</p>
        <h3 className={styles.sectionTitle}>Solicitante y solicitud</h3>
        <dl className={styles.details}>
          <div><dt>Nombre</dt><dd>{request.applicant.name} {request.applicant.lastName}</dd></div>

          <div><dt>Correo electrónico</dt><dd>{request.applicant.email}</dd></div>

          <div><dt>Modalidad solicitada</dt><dd>{planLabels[request.plan]}</dd></div>
          <div><dt>Fecha de solicitud</dt><dd>{time(request.requestedAt)}</dd></div>
          <div><dt>Versión de condiciones</dt><dd>{request.conditionsVersion}</dd></div>
          <div><dt>Versión aceptada</dt><dd>{request.acceptedVersion ?? "No aceptada"}</dd></div>
          <div><dt>Última actualización de condiciones</dt><dd>{time(request.conditionsUpdatedAt)}</dd></div>
          <div><dt>Fecha de aceptación</dt><dd>{time(request.acceptedAt)}</dd></div>
        </dl>
        <h3 className={styles.sectionTitle}>Condiciones registradas</h3>
        <dl className={`${styles.details} ${styles.conditions}`}>
          <div><dt>Duración</dt><dd>{request.conditions.months} {request.conditions.months === 1 ? "mes" : "meses"}</dd></div>
          <div><dt>Tarifa total</dt><dd>{price(request.conditions.totalPriceEur)}</dd></div>
          <div><dt>Equivalente mensual</dt><dd>{price(request.conditions.monthlyPriceEur)}</dd></div>
          <div><dt>Importe estimado</dt><dd>{price(request.conditions.estimatedAmountEur)}</dd></div>
          <div><dt>Fecha de referencia</dt><dd>{date(request.conditions.referenceDate)}</dd></div>
          <div><dt>Fin previsto (no incluido)</dt><dd>{date(request.conditions.endDate)}</dd></div>
        </dl>
        <p>Estas condiciones no equivalen a una membresía confirmada. El importe definitivo y el inicio efectivo se determinan al confirmar.</p>
        <h3 className={styles.sectionTitle}>Membresía confirmada {membership && <span className={styles.meta}>· {membership.active ? "Membresía activa" : "Membresía expirada"}</span>}</h3>
        {!membership ? <p>Sin membresía confirmada.</p> : <>
          <div className={styles.period}><span>{membership.active ? "Periodo vigente" : "Último periodo confirmado"} · {planLabels[period.plan]}</span><span>Desde {date(period.startDate)} hasta {date(period.endDate)} (fin no incluido).</span></div>
          {membership.active && membership.latestPeriod.id !== period.id && <>
            <h4 className={styles.sectionTitle}>Renovación futura confirmada</h4>
            <div className={styles.period}>{planLabels[membership.latestPeriod.plan]} · Desde {date(membership.latestPeriod.startDate)} hasta {date(membership.latestPeriod.endDate)} (fin no incluido).</div>
          </>}
        </>}
      </>}
      <MembershipConfirmation key={selected} actor={actor} request={request} query={query} page={page} onAccessError={onAccessError} onLockChange={setLocked} />
      </div>
    </AccountDialog>}
  </div>;
}
