import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import PhotoHero from "../../components/PhotoHero/PhotoHero.jsx";
import PublicImageGallery from "../../components/PublicImageGallery/PublicImageGallery.jsx";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import layout from "../establishments/EstablishmentsPage/EstablishmentsPage.module.css";
import card from "../establishments/EstablishmentsPage/EstablishmentCardLayout.module.css";
import heading from "../../styles/sectionHeading.module.css";
import { getRoutes } from "./routes.js";
import styles from "./RoutesPage.module.css";

const image = {
  small: "/images/routes/hero-1600.webp",
  medium: "/images/routes/hero-2560.webp",
  large: "/images/routes/hero-3840.webp",
  position: "90% 65%",
};
const difficulties = { easy: "Fácil", medium: "Media", difficult: "Difícil" };
const number = new Intl.NumberFormat("es-ES");

function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${number.format(hours)} h` : "", remainder ? `${remainder} min` : ""].filter(Boolean).join(" ");
}

export default function RoutesPage() {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["routes", "list"], queryFn: getRoutes,
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  return <>
    <title>Rutas · CafeRacer</title>
    <PhotoHero image={image} titleId="rutas-titulo" title="Rutas para disfrutar"
      introduction="Recorridos para descubrir paisajes y carreteras con carácter. Desde la sierra hasta la costa, Andalucía sobre dos ruedas." />
    <section className={`${layout.container} ${layout.results}`} aria-labelledby="routes-heading">
      <div className={heading.sectionHeader}>
        <p className={heading.linedEyebrow}>Rutas publicadas</p>
        <h2 id="routes-heading" className={heading.sectionTitle}>Elige tu próxima ruta</h2>
      </div>
      <p role="status" className={layout.updateStatus}>{isPending ? "Cargando rutas…" : isFetching ? "Actualizando rutas…" : ""}</p>
      <div aria-busy={isFetching} className={layout.resultContent}>
        {isError && <QueryFailure heading="h3" title="No se ha podido cargar el catálogo"
          onRetry={refetch} retrying={isFetching}>Inténtalo de nuevo para consultar las rutas.</QueryFailure>}
        {!isError && data?.items.length === 0 && <p>Todavía no hay rutas publicadas.</p>}
        {!isError && data?.items.length > 0 && <ul className={layout.list} aria-label="Rutas publicadas">
          {data.items.map(route => <li key={route.id}>
            <Link className={`${card.card} ${styles.route}`} to={`/rutas/${route.id}`} aria-label={`Ver ruta: ${route.name}`}>
              <PublicImageGallery resourceType="route" resourceId={route.id} name={route.name} preview className={`${card.media} ${styles.media}`} />
              <article className={`${card.information} ${styles.information}`}>
                {route.geographicArea !== null && <p className={`${heading.linedEyebrow} ${styles.area}`}>{route.geographicArea}</p>}
                <h3 className={styles.title}>{route.name}</h3>
                {route.shortDescription !== null && <p className={styles.description}>{route.shortDescription}</p>}
                <dl className={styles.facts}>
                  {route.approximateDistanceKm !== null && <div><dt>Distancia</dt><dd>{number.format(route.approximateDistanceKm)} km</dd></div>}
                  {route.estimatedDurationMinutes !== null && <div><dt>Duración</dt><dd>{duration(route.estimatedDurationMinutes)}</dd></div>}
                  <div><dt>Dificultad</dt><dd>{difficulties[route.difficulty]}</dd></div>
                </dl>
              </article>
            </Link>
          </li>)}
        </ul>}
      </div>
    </section>
  </>;
}
