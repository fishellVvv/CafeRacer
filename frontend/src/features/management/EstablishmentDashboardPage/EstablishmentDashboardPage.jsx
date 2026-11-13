import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import EstablishmentNavigation from "../EstablishmentNavigation/EstablishmentNavigation.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { dashboardOptions } from "./dashboard.js";
import styles from "../../workspace.module.css";
const date = value => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const states = { unpublished: "No publicado", published: "Publicado", withdrawn: "Retirado" };
export default function EstablishmentDashboardPage() {
  const { establecimientoId: id } = useParams();
  return <ParkingPage title="Resumen del establecimiento" establishmentId={id} showParkingLink={false} accessLabel="al resumen">
    {(actor, onAccessError) => <div className={styles.workspace}><EstablishmentNavigation establishmentId={id} activeSection="dashboard" />
      <Panel key={`${actor.id}:${id}`} actor={actor} id={id} onAccessError={onAccessError} /></div>}
  </ParkingPage>;
}
function Panel({ actor, id, onAccessError }) {
  const query = useQuery(dashboardOptions(actor.id, id)), denied = useParkingAccess(query.error, onAccessError), base = `/gestion/establecimientos/${id}`;
  if (denied) return null;
  return <div className={styles.content}><p>Establecimiento {id}</p>{actor.administrativeRole === "general_administrator" && <Link to="/gestion">Cambiar de establecimiento</Link>}
    {query.isPending || query.isFetching ? <p role="status">Cargando resumen…</p> : query.isError ? <section className={styles.panel}>
      <p role="alert">{query.error.status === 404 ? "El establecimiento no está disponible." : "No se ha podido consultar el resumen."}</p><button className={styles.secondary} onClick={() => query.refetch()}>Reintentar resumen</button></section> : <>
      <section className={styles.panel}><h2 className={styles.subtitle}>Indicadores</h2><dl className={styles.details}>
        {[["Próximos eventos", "upcomingEvents", "eventos"], ["Próximas salidas", "upcomingRides", "salidas"], ["Reservas futuras confirmadas", "futureConfirmedReservations", "reservas"], ["Próximos bloques de aparcamiento", "upcomingParkingBlocks", "aparcamiento"], ["Saldo promocional", "promotionalBalance", "creditos"]].map(([label, key, path]) => <div key={key}><dt><Link to={`${base}/${path}`}>{label}</Link></dt><dd>{query.data.indicators[key]}{key === "promotionalBalance" ? " créditos" : ""}</dd></div>)}
      </dl><p>Los recuentos incluyen todos los resultados; estas listas muestran hasta cinco. No indican disponibilidad de plazas.</p></section>
      <section className={styles.panel}><h2 className={styles.subtitle}>Próximas actividades</h2>{!query.data.upcomingActivities.length ? <p>No hay próximas actividades.</p> : <ul className={styles.users}>{query.data.upcomingActivities.map(item => <li key={`${item.type}:${item.id}`}><div><Link to={`${base}/${item.type === "event" ? "eventos" : "salidas"}`}>{item.type === "event" ? "Evento" : "Salida"}: {item.title} · {item.id}</Link><p><time dateTime={item.startsAt}>{date(item.startsAt)}</time> · {states[item.publicationStatus]} · {item.cancelled ? "Cancelado" : "No cancelado"}</p></div></li>)}</ul>}</section>
      <section className={styles.panel}><h2 className={styles.subtitle}>Próximos bloques</h2>{!query.data.upcomingParkingBlocks.length ? <p>No hay próximos bloques de aparcamiento.</p> : <ul className={styles.users}>{query.data.upcomingParkingBlocks.map(item => <li key={item.id}><Link to={`${base}/aparcamiento`} state={{ blockId: item.id }}>Bloque {item.id}: {date(item.startsAt)} – {date(item.endsAt)} · {item.cancelled ? "Cancelado" : "No cancelado"}</Link></li>)}</ul>}</section>
      <section className={styles.panel}><h2 className={styles.subtitle}>Accesos de creación</h2><p>En cada sección, utiliza el botón de creación para abrir su formulario.</p><div className={styles.actions}><Link to={`${base}/eventos`}>Crear evento: ir a Eventos</Link><Link to={`${base}/salidas`}>Crear salida: ir a Salidas</Link><Link to={`${base}/aparcamiento`}>Crear bloque: ir a Aparcamiento</Link></div></section>
    </>}
  </div>;
}
