import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import PublicImageGallery from "../../components/PublicImageGallery/PublicImageGallery.jsx";
import { formatActivityTime, getActivities } from "./activities.js";
import styles from "./activities.module.css";

export default function AgendaPage() {
  const [type, setType] = useState("all");
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["activities", "list", type], queryFn: ({ signal }) => getActivities(type, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  return <div className={styles.page}>
    <title>Agenda · CafeRacer</title>
    <header className={styles.introduction}><p className={styles.eyebrow}>CafeRacer · Agenda</p>
      <h1>Próximas actividades</h1><p>Encuentros y salidas para compartir la afición por las motos.</p></header>
    <section aria-labelledby="agenda-heading">
      <h2 id="agenda-heading">Eventos y salidas</h2>
      <label className={styles.filter}>Tipo de actividad
        <select value={type} onChange={event => setType(event.target.value)}>
          <option value="all">Todos</option><option value="events">Eventos</option><option value="rides">Salidas</option>
        </select>
      </label>
      <p role="status">{isPending ? "Cargando agenda…" : isFetching ? "Actualizando agenda…" : ""}</p>
      <div aria-busy={isFetching}>
        {isError && <QueryFailure heading="h3" title="No se ha podido cargar la agenda" onRetry={refetch} retrying={isFetching}>
          Inténtalo de nuevo para consultar las actividades.</QueryFailure>}
        {!isError && data?.items.length === 0 && <p>No hay actividades disponibles para este filtro.</p>}
        {!isError && data?.items.length > 0 && <ul className={styles.list} aria-label="Actividades">
          {data.items.map(item => <li className={styles.card} key={`${item.type}:${item.id}`}><article>
            <PublicImageGallery resourceType={item.type} resourceId={item.id} name={item.title} preview />
            <p className={styles.badge}>{item.type === "event" ? "Evento" : "Salida"}{item.cancelled ? " · Cancelada" : ""}</p>
            <h3>{item.title}</h3><p>{item.establishmentName}</p>
            <p>Inicio: <time dateTime={item.startsAt}>{formatActivityTime(item.startsAt)}</time></p>
            <p>Fin previsto: <time dateTime={item.expectedEndAt}>{formatActivityTime(item.expectedEndAt)}</time></p>
            <Link className={styles.link} to={`/agenda/${item.type === "event" ? "eventos" : "salidas"}/${item.id}`}
              aria-label={`Ver ${item.type === "event" ? "evento" : "salida"}: ${item.title}`}>Ver actividad →</Link>
          </article></li>)}
        </ul>}
      </div>
    </section>
  </div>;
}
