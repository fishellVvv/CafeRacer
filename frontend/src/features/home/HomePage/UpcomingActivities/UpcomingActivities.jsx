import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { getActivities } from "../../../activities/activities.js";
import QueryFailure from "../../../establishments/QueryFailure/QueryFailure.jsx";
import heading from "../../../../styles/sectionHeading.module.css";
import shared from "../HomePage.module.css";
import styles from "./UpcomingActivities.module.css";
import PublicImageGallery from "../../../../components/PublicImageGallery/PublicImageGallery.jsx";

const dateFormatter = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "2-digit",
  month: "short",
});

function activityDate(value) {
  const parts = dateFormatter.formatToParts(new Date(value));
  return {
    day: parts.find((part) => part.type === "day").value,
    month: parts
      .find((part) => part.type === "month")
      .value.replace(/\.$/u, "")
      .toLocaleUpperCase("es-ES"),
  };
}

export default function UpcomingActivities() {
  const [now, setNow] = useState(Date.now);
  const list = useQuery({
    queryKey: ["activities", "list", "all"],
    queryFn: ({ signal }) => getActivities("all", { signal }),
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (!list.dataUpdatedAt) return undefined;
    const timer = setTimeout(() => setNow(Date.now()), 0);
    return () => clearTimeout(timer);
  }, [list.dataUpdatedAt]);
  useEffect(() => {
    const next = list.data?.items
      .filter((item) => !item.cancelled)
      .map((item) => Date.parse(item.expectedEndAt))
      .filter((end) => end > Date.now())
      .sort((a, b) => a - b)[0];
    if (!next) return undefined;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(next - Date.now() + 1, 2147483647),
    );
    return () => clearTimeout(timer);
  }, [list.data, now]);
  const activities = (list.data?.items ?? [])
    .filter((item) => !item.cancelled && Date.parse(item.expectedEndAt) > now)
    .slice(0, 3);
  const { isPending: loading, isError: failed, isFetching: fetching, refetch } = list;
  return (
    <section
      className={styles.activitySection}
      aria-labelledby="home-activities"
    >
      <div className={shared.container}>
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>Próximas actividades</p>
          <div className={styles.activityHeading}>
            <h2 id="home-activities" className={heading.sectionTitle}>
              Nos vemos en la carretera
            </h2>
            <Link className={styles.activityAgendaLink} to="/agenda">
              Ver toda la agenda
            </Link>
          </div>
        </div>
        <p className={styles.activityStatus} role="status">
          {loading ? "Cargando próximas actividades…" : ""}
        </p>
        <div className={styles.activityResults} aria-busy={fetching}>
          {failed && (
            <QueryFailure
              heading="h3"
              title="No se han podido cargar las próximas actividades"
              onRetry={refetch}
              retrying={fetching}
            >
              Inténtalo de nuevo para consultar las actividades.
            </QueryFailure>
          )}
          {!failed && !loading && activities.length === 0 && (
            <p>No hay próximas actividades disponibles.</p>
          )}
          {!failed && !loading && activities.length > 0 && (
            <div className={styles.activityGrid}>
              {activities.map((activity) => {
                const date = activityDate(activity.startsAt);
                const location =
                  activity.type === "event"
                    ? activity.establishmentName
                    : activity.meetingPoint;
                return (
                  <article
                    className={styles.activityItem}
                    key={`${activity.type}:${activity.id}`}
                  >
                    <Link
                      className={styles.activityCard}
                      to={`/agenda/${activity.type === "event" ? "eventos" : "salidas"}/${activity.id}`}
                    >
                      <div className={styles.activityThumbnail}>
                        <PublicImageGallery
                          resourceType={activity.type}
                          resourceId={activity.id}
                          name={activity.title}
                          preview
                          className={styles.activityImage}
                        />

                        <time
                          className={styles.activityDate}
                          dateTime={activity.startsAt}
                        >
                          <span>{date.month}</span>
                          <span>{date.day}</span>
                        </time>
                      </div>
                      <div className={styles.activityContent}>
                        <h3>{activity.title}</h3>
                        <p className={styles.activityMeta}>
                          <span>
                            <span
                              className={styles.activityLocationIcon}
                              aria-hidden="true"
                            />
                            {location}
                          </span>
                          <span>
                            <span
                              className={`${styles.activityTypeIcon} ${activity.type === "event" ? styles.activityEventIcon : ""}`}
                              aria-hidden="true"
                            />
                            {activity.type === "event"
                              ? "Evento"
                              : "Salida organizada"}
                          </span>
                        </p>
                        {activity.description && (
                          <p className={styles.activityDescription}>
                            {activity.description}
                          </p>
                        )}
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
