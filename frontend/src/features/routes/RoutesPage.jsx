import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import PublicImageGallery from "../../components/PublicImageGallery/PublicImageGallery.jsx";
import RouteFacts from "./RouteFacts.jsx";
import { getRoutes } from "./routes.js";
import styles from "./routes.module.css";

export default function RoutesPage() {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["routes", "list"], queryFn: getRoutes,
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  return <div className={styles.page}>
    <title>Rutas · CafeRacer</title>
    <header className={styles.introduction}>
      <p className={styles.eyebrow}>CafeRacer · En carretera</p>
      <h1>Nuestras rutas</h1>
      <p>Descubre recorridos para disfrutar de la carretera sobre dos ruedas.</p>
    </header>
    <section aria-labelledby="routes-heading">
      <h2 id="routes-heading">Rutas publicadas</h2>
      <p role="status">{isPending ? "Cargando rutas…" : isFetching ? "Actualizando rutas…" : ""}</p>
      <div aria-busy={isFetching}>
        {isError && <QueryFailure heading="h3" title="No se ha podido cargar el catálogo"
          onRetry={refetch} retrying={isFetching}>Inténtalo de nuevo para consultar las rutas.</QueryFailure>}
        {!isError && data?.items.length === 0 && <p>Todavía no hay rutas publicadas.</p>}
        {!isError && data?.items.length > 0 && <ul className={styles.list} aria-label="Rutas publicadas">
          {data.items.map(route => <li className={styles.card} key={route.id}>
            <article>
              <PublicImageGallery resourceType="route" resourceId={route.id} name={route.name} preview />
              <h3>{route.name}</h3>
              {route.shortDescription && <p className={styles.description}>{route.shortDescription}</p>}
              <RouteFacts route={route} />
              <Link className={styles.link} to={`/rutas/${route.id}`} aria-label={`Ver ruta: ${route.name}`}>Ver ruta →</Link>
            </article>
          </li>)}
        </ul>}
      </div>
    </section>
  </div>;
}
