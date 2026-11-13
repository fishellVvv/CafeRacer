import { useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import { adminEstablishmentsOptions } from "../../establishments/administration.js";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import styles from "../../workspace.module.css";

export default function ManagementEntryPage() {
  return <ParkingPage title="Gestión de establecimientos" showParkingLink={false}>{(actor, onAccessError) =>
    actor.administrativeRole === "general_administrator" ? <Selection key={actor.id} actor={actor} onAccessError={onAccessError} /> :
      actor.administrativeRole === "establishment_manager" ? actor.managedEstablishmentId ? <Navigate replace to={`/gestion/establecimientos/${actor.managedEstablishmentId}`} /> : <p>No tienes un establecimiento asignado.</p> : <p role="alert">Acceso denegado. Se requiere permiso de gestión.</p>}
  </ParkingPage>;
}
function Selection({ actor, onAccessError }) {
  const query = useQuery(adminEstablishmentsOptions(actor.id)), denied = useParkingAccess(query.error, onAccessError);
  if (denied) return null;
  return <section className={styles.panel}><h2 className={styles.subtitle}>Selecciona un establecimiento</h2>
    {query.isPending || query.isFetching ? <p role="status">Cargando establecimientos…</p> : query.isError ? <><p role="alert">No se han podido consultar los establecimientos.</p><button className={styles.secondary} onClick={() => query.refetch()}>Reintentar</button></> :
      !query.data.items.length ? <p>No hay establecimientos.</p> : <ul className={styles.users}>{query.data.items.map(item => <li key={item.id}><Link to={`/gestion/establecimientos/${item.id}`}>{item.tradeName} · {item.active ? "Activo" : "Inactivo"}</Link></li>)}</ul>}
  </section>;
}
