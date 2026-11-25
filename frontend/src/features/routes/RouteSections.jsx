import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import PhotoHero from "../../components/PhotoHero/PhotoHero.jsx";
import PhotoCarousel from "../../components/PhotoCarousel/PhotoCarousel.jsx";
import PublicImage from "../../components/PublicImageGallery/PublicImage/PublicImage.jsx";
import { publicImagesOptions } from "../../components/PublicImageGallery/publicImages.js";
import { imageContentUrl } from "../imageGalleries.js";
import detail from "../establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentDetail.module.css";
import about from "../establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentAbout/EstablishmentAbout.module.css";
import back from "../establishments/EstablishmentDetailPage/DetailQuery/DetailQuery.module.css";
import heading from "../../styles/sectionHeading.module.css";
import GpxDownload from "./GpxDownload/GpxDownload.jsx";
import styles from "./RouteDetailPage.module.css";

const difficulties = { easy: "Fácil", medium: "Media", difficult: "Difícil" };
const types = { linear: "Lineal", circular: "Circular" };
const roles = { departure: "Salida", intermediate: "Paso", arrival: "Llegada" };
const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

export function PhotoDetailIntro({ resourceType, resourceId, name, introduction, description, eyebrow, backTo, backLabel, sectionEyebrow, sectionTitle }) {
  const { data, isError } = useQuery(publicImagesOptions(resourceType, resourceId));
  const images = isError ? [] : data ?? [];
  const primary = images.find(image => image.isPrimary);
  const ordered = primary ? [primary, ...images.filter(image => !image.isPrimary)] : images;
  const image = primary && { src: imageContentUrl(primary.fileId, resourceType, resourceId, "large"), position: "center" };
  return <>
    <PhotoHero image={image} title={name} titleId="photo-detail-title" introduction={introduction} className={styles.hero}
      beforeTitle={<><Link className={`${back.backLink} ${styles.backLink}`} to={backTo}>{backLabel}</Link>
        {eyebrow && <p className={styles.area}>{eyebrow}</p>}</>} />
    <section className={about.about} aria-labelledby="photo-detail-description">
      <div><div className={heading.sectionHeader}><p className={heading.linedEyebrow}>{sectionEyebrow}</p>
        <h2 className={heading.sectionTitle} id="photo-detail-description">{sectionTitle}</h2></div>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      <PhotoCarousel label={`Imágenes de ${name}`}>
        {ordered.map((photo, index) => <PublicImage key={photo.fileId} resourceType={resourceType} resourceId={resourceId}
          image={photo} variant="large" className={about.image}
          alt={`${photo.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`} de ${name}`} />)}
      </PhotoCarousel>
    </section>
  </>;
}

export function RouteSections({ route, resourceType = "route", resourceId = route.id }) {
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
        <GpxDownload key={`${resourceType}:${resourceId}`} resourceType={resourceType} resourceId={resourceId} hasGpx={route.hasGpx} />
        {mapUrl && <a className={styles.mapLink} href={mapUrl} target="_blank" rel="noopener noreferrer"
          aria-label="Abrir en Google Maps (se abre en una pestaña nueva)">Abrir en Google Maps</a>}
      </div>
    </section>
  </>;
}
