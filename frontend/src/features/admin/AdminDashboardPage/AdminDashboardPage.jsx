import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { operationLabels, resourceLabels } from "../AdminAuditPage/audit.js";
import { dashboardOptions, planLabels } from "./dashboard.js";
import styles from "../../workspace.module.css";
import local from "./AdminDashboardPage.module.css";
import summary from "../../account/AccountSummaryPage/AccountSummaryPage.module.css";
const date = value => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)).replace(",", "");
export default function AdminDashboardPage() {
  return <AdminPage title="Resumen administrativo">{(actor, onAccessError) => <Panel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}
function Panel({ actor, onAccessError }) {
  const query = useQuery(dashboardOptions(actor.id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return null;
  if (query.isPending || query.isFetching) return <p role="status">Cargando resumen administrativo…</p>;
  if (query.isError) return <div className={styles.error}><p role="alert">No se ha podido consultar el resumen administrativo.</p><button className={styles.secondary} onClick={() => query.refetch()}>Reintentar resumen</button></div>;
  const indicators = [
    ["Establecimientos activos", "activeEstablishments", "establecimientos", "Ver locales"],
    ["Cuentas activas", "activeUsers", "usuarios", "Ver usuarios"],
    ["Solicitudes pendientes", "pendingMembershipRequests", "membresias", "Ver membresías"],
    ["Rutas publicadas", "publishedRoutes", "rutas", "Ver rutas"],
  ];
  return <div>
    <dl className={summary.summaryGrid}>
      {indicators.map(([label, key, path, link]) => <div className={`${summary.summaryCard} ${local.indicator}`} key={key}>
        <dt className={summary.cardLabel}>{label}</dt><dd className={summary.cardValue}>{String(query.data.indicators[key]).padStart(2, "0")}</dd>
        <Link className={summary.link} to={`/admin/${path}`}>{link}</Link>
      </div>)}
    </dl>
    <section className={summary.section} aria-labelledby="admin-requests">
      <h2 id="admin-requests" className={summary.subtitle}>Solicitudes de membresía</h2>
      {!query.data.pendingMembershipRequests.length ? <p>No hay solicitudes pendientes.</p> : <ul className={summary.reservationList}>{query.data.pendingMembershipRequests.map(item => <li key={item.id} className={summary.reservation}>
        <span><span>{item.applicantName} {item.applicantLastName}</span> · <span className={local.secondary}>Usuario {item.applicantId}</span></span>
        <span>{planLabels[item.plan]} · <span className={local.secondary}>Solicitud {item.id}</span></span><span className={summary.reservationStatus}>Pendiente</span>
        <time dateTime={item.requestedAt}>{date(item.requestedAt)}</time>
      </li>)}</ul>}
      <div className={local.listAction}><Link className={summary.link} to="/admin/membresias">Ver membresías</Link></div>
    </section>
    <section className={summary.section} aria-labelledby="admin-activity">
      <h2 id="admin-activity" className={summary.subtitle}>Actividad administrativa</h2>
      {!query.data.recentOperations.length ? <p>No hay operaciones recientes.</p> : <ul className={summary.reservationList}>{query.data.recentOperations.map(item => <li key={item.id} className={summary.reservation}>
        <span>{resourceLabels[item.resource.type]} {item.resource.id} · <span className={local.secondary}>Operación {item.id}</span></span>
        <span>{item.responsibleUser ? <>{item.responsibleUser.name} {item.responsibleUser.lastName} · <span className={local.secondary}>Usuario {item.responsibleUser.id}</span></> : `Sistema · ${item.systemOrigin}`}</span>
        <span className={summary.reservationStatus}>{operationLabels[item.operationType]}</span><time dateTime={item.occurredAt}>{date(item.occurredAt)}</time>
      </li>)}</ul>}
      <div className={local.listAction}><Link className={summary.link} to="/admin/trazabilidad">Ver trazabilidad</Link></div>
    </section>
  </div>;
}
