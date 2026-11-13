import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { operationLabels, resourceLabels } from "../AdminAuditPage/audit.js";
import { dashboardOptions, planLabels } from "./dashboard.js";
import styles from "../../workspace.module.css";
import local from "./AdminDashboardPage.module.css";
const date = value => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
export default function AdminDashboardPage() {
  return <AdminPage title="Resumen administrativo">{(actor, onAccessError) => <Panel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}
function Panel({ actor, onAccessError }) {
  const query = useQuery(dashboardOptions(actor.id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return null;
  if (query.isPending || query.isFetching) return <p role="status">Cargando resumen administrativo…</p>;
  if (query.isError) return <div className={styles.error}><p role="alert">No se ha podido consultar el resumen administrativo.</p><button className={styles.secondary} onClick={() => query.refetch()}>Reintentar resumen</button></div>;
  return <div className={styles.layout}>
    <section className={styles.panel}><h2 className={styles.subtitle}>Indicadores generales</h2><dl className={local.indicators}>
      {[["Establecimientos activos", "activeEstablishments", "establecimientos"], ["Usuarios con cuenta activa", "activeUsers", "usuarios"], ["Solicitudes de membresía pendientes", "pendingMembershipRequests", "membresias"], ["Rutas publicadas", "publishedRoutes", "rutas"]].map(([label, key, path]) => <div className={local.indicator} key={key}><dt><Link to={`/admin/${path}`}>{label}</Link></dt><dd>{query.data.indicators[key]}</dd></div>)}
    </dl><p>Los indicadores incluyen todos los resultados. Cuenta activa y membresía activa son conceptos distintos.</p></section>
    <section className={styles.panel}><h2 className={styles.subtitle}>Solicitudes pendientes</h2>
      {!query.data.pendingMembershipRequests.length ? <p>No hay solicitudes pendientes.</p> : <ul className={styles.users}>{query.data.pendingMembershipRequests.map(item => <li key={item.id}><div>
        <h3>{item.applicantName} {item.applicantLastName}</h3><p>{planLabels[item.plan]} · Pendiente · Solicitud {item.id} · Usuario {item.applicantId}</p><time dateTime={item.requestedAt}>{date(item.requestedAt)}</time>
      </div></li>)}</ul>}<Link to="/admin/membresias">Gestionar solicitudes</Link>
    </section>
    <section className={styles.panel}><h2 className={styles.subtitle}>Operaciones recientes</h2>
      {!query.data.recentOperations.length ? <p>No hay operaciones recientes.</p> : <ul className={styles.users}>{query.data.recentOperations.map(item => <li key={item.id}><div><h3>{operationLabels[item.operationType]} · Operación {item.id}</h3>
        <p>{item.responsibleUser ? `${item.responsibleUser.name} ${item.responsibleUser.lastName} · Usuario ${item.responsibleUser.id}` : `Sistema · ${item.systemOrigin}`}</p>
        <p>{resourceLabels[item.resource.type]} {item.resource.id}</p><time dateTime={item.occurredAt}>{date(item.occurredAt)}</time></div></li>)}</ul>}<Link to="/admin/trazabilidad">Consultar historial completo</Link>
    </section>
    <section className={styles.panel}><h2 className={styles.subtitle}>Accesos rápidos</h2><p>Para crear un establecimiento, abre su sección y utiliza el botón de creación.</p><div className={styles.actions}>
      <Link to="/admin/establecimientos">Crear establecimiento: ir a Establecimientos</Link><Link to="/admin/usuarios">Gestionar usuarios</Link><Link to="/admin/merchandising">Gestionar merchandising</Link>
    </div></section>
  </div>;
}
