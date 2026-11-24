import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import PhotoHero from "../../components/PhotoHero/PhotoHero.jsx";
import PhotoCarousel from "../../components/PhotoCarousel/PhotoCarousel.jsx";
import PublicImage from "../../components/PublicImageGallery/PublicImage/PublicImage.jsx";
import { publicImagesOptions } from "../../components/PublicImageGallery/publicImages.js";
import { imageContentUrl } from "../imageGalleries.js";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import detail from "../establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentDetail.module.css";
import about from "../establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentAbout/EstablishmentAbout.module.css";
import back from "../establishments/EstablishmentDetailPage/DetailQuery/DetailQuery.module.css";
import heading from "../../styles/sectionHeading.module.css";
import GpxDownload from "./GpxDownload/GpxDownload.jsx";
import { getRoute } from "./routes.js";
import styles from "./RouteDetailPage.module.css";

const difficulties = { easy: "Fácil", medium: "Media", difficult: "Difícil" };
const types = { linear: "Lineal", circular: "Circular" };
const roles = { departure: "Salida", intermediate: "Paso", arrival: "Llegada" };
const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

function RouteContent({ route }) {
  const { data, isError } = useQuery(publicImagesOptions("route", route.id));
  const images = isError ? [] : data ?? [];
  const primary = images.find(image => image.isPrimary);
  const ordered = primary ? [primary, ...images.filter(image => !image.isPrimary)] : images;
  const image = primary && { src: imageContentUrl(primary.fileId, "route", route.id, "large"), position: "center" };
  const minutes = route.estimatedDurationMinutes;
  const duration = minutes === null ? null : [Math.floor(minutes / 60) ? `${number.format(Math.floor(minutes / 60))} h` : "", minutes % 60 ? `${minutes % 60} min` : ""].filter(Boolean).join(" ");
  const facts = [
    ["Distancia", route.approximateDistanceKm === null ? null : `${number.format(route.approximateDistanceKm)} km`],
    ["Duración", duration], ["Dificultad", difficulties[route.difficulty]], ["Tipo de recorrido", types[route.routeType]],
    ["Offroad", route.offroadPercentage === null ? null : `${number.format(route.offroadPercentage)} %`],
  ];
  const pointCoordinates = route.points.map(point => `${point.latitude},${point.longitude}`);
  const mapParams = new URLSearchParams({ api: "1" });
  if (pointCoordinates.length === 1) mapParams.set("query", pointCoordinates[0]);
  if (pointCoordinates.length >= 2 && pointCoordinates.length <= 5) {
    mapParams.set("origin", pointCoordinates[0]);
    mapParams.set("destination", pointCoordinates.at(-1));
    if (pointCoordinates.length > 2) mapParams.set("waypoints", pointCoordinates.slice(1, -1).join("|"));
  }
  const mapUrl = pointCoordinates.length && pointCoordinates.length <= 5
    ? `https://www.google.com/maps/${pointCoordinates.length === 1 ? "search" : "dir"}/?${mapParams}` : null;
  return <>
    <PhotoHero image={image} title={route.name} titleId="route-title" introduction={route.shortDescription} className={styles.hero}
      beforeTitle={<><Link className={`${back.backLink} ${styles.backLink}`} to="/rutas">Volver a rutas</Link>
        {route.geographicArea && <p className={styles.area}>{route.geographicArea}</p>}</>} />
    <section className={about.about} aria-labelledby="route-description">
      <div><div className={heading.sectionHeader}><p className={heading.linedEyebrow}>Descubre la ruta</p>
        <h2 className={heading.sectionTitle} id="route-description">El recorrido</h2></div>
        {route.fullDescription && <p className={styles.description}>{route.fullDescription}</p>}
      </div>
      <PhotoCarousel label={`Imágenes de ${route.name}`}>
        {ordered.map((photo, index) => <PublicImage key={photo.fileId} resourceType="route" resourceId={route.id}
          image={photo} variant="large" className={about.image}
          alt={`${photo.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`} de ${route.name}`} />)}
      </PhotoCarousel>
    </section>
    <section className={`${detail.container} ${detail.section}`} aria-labelledby="route-facts">
      <div className={heading.sectionHeader}><p className={heading.linedEyebrow}>Características</p>
        <h2 className={heading.sectionTitle} id="route-facts">Datos de la ruta</h2></div>
      <dl className={styles.facts}>{facts.filter(([, value]) => value !== null).map(([label, value]) =>
        <div className={styles.fact} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
    <section className={`${detail.container} ${detail.section}`} aria-labelledby="route-points">
      <div className={heading.sectionHeader}><p className={heading.linedEyebrow}>Itinerario</p>
        <h2 className={heading.sectionTitle} id="route-points">Puntos del recorrido</h2></div>
      {route.points.length ? <ol className={styles.points}>{route.points.map((point, index) =>
        <li className={styles.point} key={point.id}><span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <span className={`${heading.linedEyebrow} ${styles.pointRole}`}>{roles[point.role]}</span>
          <div className={styles.pointContent}>
            {point.name && <h3 className={styles.pointName}>{point.name}</h3>}
          </div>
          <span className={styles.coordinates}>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</span>
        </li>)}</ol> : <p>No hay puntos disponibles.</p>}
    </section>
    <section className={`${detail.container} ${detail.lastSection}`} aria-labelledby="route-gpx">
      <div className={heading.sectionHeader}><p className={heading.linedEyebrow}>Recorrido y descarga</p>
        <h2 className={heading.sectionTitle} id="route-gpx">Sigue esta ruta</h2></div>
      <div className={styles.routeActions}>
        <GpxDownload key={route.id} resourceId={route.id} hasGpx={route.hasGpx} />
        {mapUrl && <a className={styles.mapLink} href={mapUrl} target="_blank" rel="noopener noreferrer"
          aria-label="Abrir en Google Maps (se abre en una pestaña nueva)">Abrir en Google Maps</a>}
      </div>
    </section>
  </>;
}

export default function RouteDetailPage() {
  const { rutaId } = useParams();
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["routes", "detail", rutaId], queryFn: ({ signal }) => getRoute(rutaId, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  const visible = terminal ? undefined : data;
  return <>
    <title>{visible ? `${visible.name} · CafeRacer` : "Ruta · CafeRacer"}</title>
    {!visible && <div className={detail.container}><Link className={back.backLink} to="/rutas">Volver a rutas</Link></div>}
    <p role="status" className={detail.container}>{isPending ? "Cargando ruta…" : isFetching ? "Actualizando ruta…" : ""}</p>
    <div aria-busy={isFetching}>
      {isError && <div className={detail.feedback}><QueryFailure heading={visible ? "h2" : "h1"}
        title={error.status === 404 ? "Ruta no disponible" : error.status === 400 ? "Dirección de ruta no válida" : "No se ha podido cargar la ruta"}
        onRetry={terminal ? undefined : refetch} retrying={isFetching}>
        {terminal ? "Comprueba el enlace o vuelve al catálogo." : visible
          ? "No se ha podido actualizar. La información anterior puede haber cambiado."
          : "Inténtalo de nuevo para consultar la ruta."}
      </QueryFailure></div>}
      {visible && <RouteContent key={visible.id} route={visible} />}
    </div>
  </>;
}
