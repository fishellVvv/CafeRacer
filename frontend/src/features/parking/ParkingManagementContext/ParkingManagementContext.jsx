import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { adminEstablishmentsOptions } from "../../establishments/administration.js";
import { useParkingAccess } from "../useParkingAccess.js";
import shared from "../../workspace.module.css";
import styles from "../parking.module.css";

export default function ParkingManagementContext({ actor, establishmentId = "", onAccessError }) {
  const admin = actor.administrativeRole === "general_administrator", [selected, setSelected] = useState(establishmentId);
  const query = useQuery({ ...adminEstablishmentsOptions(actor.id), enabled: admin });
  const denied = useParkingAccess(query.error, onAccessError);
  if (actor.administrativeRole === "establishment_manager") return <div className={styles.entry}>
    {actor.managedEstablishmentId ? <Link to={`/gestion/establecimientos/${actor.managedEstablishmentId}/aparcamiento`}>Gestionar bloques de mi establecimiento</Link>
      : <p>No tienes un establecimiento asignado para gestionar bloques.</p>}
  </div>;
  if (!admin) return null;
  return <section className={`${styles.entry} ${styles.stack}`} aria-labelledby="management-context">
    <h2 className={shared.subtitle} id="management-context">Gestionar aparcamiento</h2>
    {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending || query.isFetching ? <p role="status">Cargando establecimientos de gestión…</p>
      : query.isError ? <><p role="alert">No se han podido cargar los establecimientos.</p><button className={shared.secondary} onClick={() => query.refetch()}>Reintentar establecimientos</button></>
        : !query.data.items.length ? <p>No hay establecimientos registrados.</p>
          : <><div className={shared.field}><label htmlFor="parking-management-establishment">Establecimiento de gestión</label>
            <select id="parking-management-establishment" value={selected} onChange={event => setSelected(event.target.value)}>
              <option value="">Selecciona un establecimiento</option>{query.data.items.map(item => <option key={item.id} value={item.id}>{item.tradeName}{item.active ? "" : " · Inactivo"}</option>)}
            </select></div>
          {query.data.items.some(item => item.id === selected) && <><Link to={`/gestion/establecimientos/${selected}/aparcamiento`}>Abrir gestión de bloques</Link>
            <Link to={`/gestion/establecimientos/${selected}/informacion`}>Abrir información operativa</Link></>}</>}
  </section>;
}
