import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import RouteFacts from "./RouteFacts.jsx";
import { getRoute } from "./routes.js";
import styles from "./routes.module.css";

const roles = { departure: "Salida", intermediate: "Punto intermedio", arrival: "Llegada" };

export default function RouteDetailPage() {
  const { rutaId } = useParams();
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["routes", "detail", rutaId], queryFn: ({ signal }) => getRoute(rutaId, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  const visible = terminal ? undefined : data;
  return <div className={styles.page}>
    <title>{visible ? `${visible.name} · CafeRacer` : "Ruta · CafeRacer"}</title>
    <Link className={styles.link} to="/rutas">← Volver a rutas</Link>
    <p role="status">{isPending ? "Cargando ruta…" : isFetching ? "Actualizando ruta…" : ""}</p>
    <div aria-busy={isFetching}>
      {isError && <QueryFailure heading={visible ? "h2" : "h1"}
        title={error.status === 404 ? "Ruta no disponible" : error.status === 400 ? "Dirección de ruta no válida" : "No se ha podido cargar la ruta"}
        onRetry={terminal ? undefined : refetch} retrying={isFetching}>
        {terminal ? "Comprueba el enlace o vuelve al catálogo." : visible
          ? "No se ha podido actualizar. La información anterior puede haber cambiado."
          : "Inténtalo de nuevo para consultar la ruta."}
      </QueryFailure>}
      {visible && <article>
        <header className={styles.introduction}>
          <p className={styles.eyebrow}>Ruta CafeRacer</p>
          <h1>{visible.name}</h1>
          {visible.shortDescription && <p className={styles.description}>{visible.shortDescription}</p>}
        </header>
        <section aria-labelledby="route-facts">
          <h2 id="route-facts">Características</h2>
          <RouteFacts route={visible} />
        </section>
        {visible.fullDescription && <section aria-labelledby="route-description">
          <h2 id="route-description">Sobre la ruta</h2>
          <p className={styles.description}>{visible.fullDescription}</p>
        </section>}
        <section aria-labelledby="route-points">
          <h2 id="route-points">Puntos del recorrido</h2>
          {visible.points.length === 0 ? <p>No hay puntos disponibles.</p> :
            <ol className={styles.points}>
              {visible.points.map(point => <li key={point.id} className={styles.point}>
                <h3>{roles[point.role]}{point.name ? ` · ${point.name}` : ""}</h3>
                <p>Coordenadas: {point.latitude}, {point.longitude}</p>
                {point.establishmentId && <Link className={styles.link} to={`/establecimientos/${point.establishmentId}`}>Ver establecimiento</Link>}
              </li>)}
            </ol>}
        </section>
      </article>}
    </div>
  </div>;
}
