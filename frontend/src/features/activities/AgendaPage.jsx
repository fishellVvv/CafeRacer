import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import PhotoHero from "../../components/PhotoHero/PhotoHero.jsx";
import PublicImageGallery from "../../components/PublicImageGallery/PublicImageGallery.jsx";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import layout from "../establishments/EstablishmentsPage/EstablishmentsPage.module.css";
import card from "../establishments/EstablishmentsPage/EstablishmentCardLayout.module.css";
import heading from "../../styles/sectionHeading.module.css";
import {
  activityDate,
  formatActivityTime,
  getActivities,
} from "./activities.js";
import styles from "./AgendaPage.module.css";

const image = {
  small: "/images/agenda/hero-1600.webp",
  medium: "/images/agenda/hero-2560.webp",
  large: "/images/agenda/hero-3840.webp",
  position: "90% 65%",
};
const filters = [
  ["all", "Todos"],
  ["events", "Eventos"],
  ["rides", "Salidas"],
];
const madridDay = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });
const madridTime = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function displayTime(value, includeDate) {
  const date = new Date(value);
  return `${includeDate ? `${madridDay.format(date)} · ` : ""}${madridTime.format(date)}`;
}

export default function AgendaPage() {
  const [type, setType] = useState("all");
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["activities", "list", type],
    queryFn: ({ signal }) => getActivities(type, { signal }),
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <title>Agenda · CafeRacer</title>
      <PhotoHero
        image={image}
        titleId="agenda-title"
        title="Agenda CafeRacer"
        introduction="Encuentros y salidas para compartir la afición por las motos."
      />
      <section
        className={`${layout.container} ${layout.results}`}
        aria-labelledby="agenda-heading"
      >
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>Eventos y salidas</p>
          <h2 className={heading.sectionTitle} id="agenda-heading">
            Próximas actividades
          </h2>
        </div>
        <div
          className={styles.filters}
          role="group"
          aria-label="Tipo de actividad"
        >
          {filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={styles.filter}
              aria-pressed={type === value}
              onClick={() => setType(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className={layout.updateStatus} role="status">
          {isPending
            ? "Cargando agenda…"
            : isFetching
              ? "Actualizando agenda…"
              : ""}
        </p>
        <div aria-busy={isFetching} className={layout.resultContent}>
          {isError && (
            <QueryFailure
              heading="h3"
              title="No se ha podido cargar la agenda"
              onRetry={refetch}
              retrying={isFetching}
            >
              Inténtalo de nuevo para consultar las actividades.
            </QueryFailure>
          )}
          {!isError && data?.items.length === 0 && (
            <p>No hay actividades disponibles para este filtro.</p>
          )}
          {!isError && data?.items.length > 0 && (
            <ul className={layout.list} aria-label="Actividades">
              {data.items.map((item) => {
                const date = activityDate(item.startsAt);
                const differentDays = madridDay.format(new Date(item.startsAt)) !== madridDay.format(new Date(item.expectedEndAt));
                const typeName =
                  item.type === "event" ? "Evento" : "Salida organizada";
                return (
                  <li key={`${item.type}:${item.id}`}>
                    <Link
                      className={`${card.card} ${styles.card}`}
                      to={`/agenda/${item.type === "event" ? "eventos" : "salidas"}/${item.id}`}
                      aria-label={`Ver ${item.type === "event" ? "evento" : "salida"}: ${item.title}`}
                    >
                      <div className={`${card.media} ${styles.media}`}>
                        <PublicImageGallery
                          resourceType={item.type}
                          resourceId={item.id}
                          name={item.title}
                          preview
                          className={styles.image}
                        />
                        <time
                          className={styles.date}
                          dateTime={item.startsAt}
                          aria-label={formatActivityTime(item.startsAt)}
                        >
                          <span>{date.month}</span>
                          <span>{date.day}</span>
                        </time>
                      </div>
                      <article
                        className={`${card.information} ${styles.information}`}
                      >
                        <p className={`${heading.linedEyebrow} ${styles.meta}`}>
                          {typeName} · {item.establishmentName}
                          {item.cancelled && " · Cancelada"}
                        </p>
                        <h3 className={styles.title}>{item.title}</h3>
                        {item.description !== null && (
                          <p className={styles.description}>
                            {item.description}
                          </p>
                        )}
                      </article>
                      <dl className={styles.facts}>
                        <div><dt>{item.type === "event" ? "Inicio" : "Salida"}</dt><dd><time dateTime={item.startsAt}>{displayTime(item.startsAt, differentDays)}</time></dd></div>
                        <div><dt>{item.type === "event" ? "Fin previsto" : "Regreso previsto"}</dt><dd><time dateTime={item.expectedEndAt}>{displayTime(item.expectedEndAt, differentDays)}</time></dd></div>
                        {item.type === "ride" && <div className={styles.meetingPoint}><dt>Punto de encuentro</dt><dd>{item.meetingPoint}</dd></div>}
                      </dl>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
