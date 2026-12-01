import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { dashboardOptions } from "./dashboard.js";
import styles from "../../workspace.module.css";
import summary from "../../account/AccountSummaryPage/AccountSummaryPage.module.css";
import dashboard from "../../admin/AdminDashboardPage/AdminDashboardPage.module.css";
import local from "./EstablishmentDashboardPage.module.css";
import OccupancyIndicator from "../../../components/OccupancyIndicator/OccupancyIndicator.jsx";
const date = value => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)).replace(",", "");
const states = { unpublished: "No publicado", published: "Publicado", withdrawn: "Retirado" };
export default function EstablishmentDashboardPage() {
  const { establecimientoId: id } = useParams();
  return <ParkingPage title="Resumen del establecimiento" establishmentId={id} showParkingLink={false} accessLabel="al resumen">
    {(actor, onAccessError) => <Panel key={`${actor.id}:${id}`} actor={actor} id={id} onAccessError={onAccessError} />}
  </ParkingPage>;
}
function Panel({ actor, id, onAccessError }) {
  const query = useQuery(dashboardOptions(actor.id, id)), denied = useParkingAccess(query.error, onAccessError), base = `/gestion/establecimientos/${id}`;
  if (denied) return null;
  return <div className={styles.content}>
    {query.isPending || query.isFetching ? <p role="status">Cargando resumen…</p> : query.isError ? <section className={styles.panel}>
      <p role="alert">{query.error.status === 404 ? "El establecimiento no está disponible." : "No se ha podido consultar el resumen."}</p><button className={styles.secondary} onClick={() => query.refetch()}>Reintentar resumen</button></section> : <>
      <dl className={summary.summaryGrid}>
        {[["Próximos eventos", "upcomingEvents", "eventos", "Ver eventos"], ["Próximas salidas", "upcomingRides", "salidas", "Ver salidas"], ["Reservas futuras confirmadas", "futureConfirmedReservations", "reservas", "Ver reservas"], ["Saldo promocional", "promotionalBalance", "creditos", "Ver créditos"]].map(([label, key, path, action]) => <div className={`${summary.summaryCard} ${dashboard.indicator}`} key={key}>
          <dt className={summary.cardLabel}>{label}</dt><dd className={summary.cardValue}>{String(query.data.indicators[key]).padStart(2, "0")}{key === "promotionalBalance" && <span className={summary.cardDetail}> créditos</span>}</dd>
          <Link className={summary.link} to={`${base}/${path}`}>{action}</Link>
        </div>)}
      </dl>
      <section className={summary.section} aria-labelledby="management-activities">
        <h2 id="management-activities" className={summary.subtitle}>Próximas actividades</h2>
        {!query.data.upcomingActivities.length ? <p>No hay próximas actividades.</p> : <ul className={summary.reservationList}>{query.data.upcomingActivities.map(item => <li key={`${item.type}:${item.id}`}>
          <Link className={local.activityRow} to={`${base}/${item.type === "event" ? "eventos" : "salidas"}`}><span>{item.type === "event" ? "Evento" : "Salida"}: {item.title}</span>
          <span className={dashboard.secondary}>ID {item.id}</span><span className={summary.reservationStatus}>{states[item.publicationStatus]} · {item.cancelled ? "Cancelado" : "No cancelado"}</span><time dateTime={item.startsAt}>{date(item.startsAt)}</time>
          </Link>
        </li>)}</ul>}
      </section>
      <section className={summary.section} aria-labelledby="management-blocks">
        <div className={local.blockHeader}><h2 id="management-blocks" className={summary.subtitle}>Próximos bloques</h2><span className={dashboard.secondary} aria-label={`Total de próximos bloques: ${query.data.indicators.upcomingParkingBlocks}`}>{String(query.data.indicators.upcomingParkingBlocks).padStart(2, "0")} bloques</span></div>
        {!query.data.upcomingParkingBlocks.length ? <p>No hay próximos bloques de aparcamiento.</p> : <ul className={summary.reservationList}>{query.data.upcomingParkingBlocks.map(item => <li key={item.id}>
          <Link className={`${local.activityRow} ${local.blockRow}`} to={`${base}/aparcamiento`} state={{ blockId: item.id }}>
          <span><time dateTime={item.startsAt}>{date(item.startsAt)}</time> – <time dateTime={item.endsAt}>{date(item.startsAt).slice(0, 10) === date(item.endsAt).slice(0, 10) ? date(item.endsAt).slice(11) : date(item.endsAt)}</time></span>
          <OccupancyIndicator capacity={item.capacity} availablePlaces={item.availablePlaces} /><span>{item.creditCost} créditos</span><span className={dashboard.secondary}>Bloque {item.id.padStart(3, "0")}</span>
          </Link>
        </li>)}</ul>}
      </section>
    </>}
  </div>;
}
