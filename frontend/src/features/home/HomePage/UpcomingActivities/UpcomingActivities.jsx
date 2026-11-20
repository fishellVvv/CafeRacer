import { Link } from "react-router";
import shared from "../HomePage.module.css";
import styles from "./UpcomingActivities.module.css";

const upcomingActivities = [
  {
    month: "ABR",
    day: "12",
    title: "Ruta Sierra de Guadarrama",
    location: "Madrid",
    type: "Salida en grupo",
    description: "Carreteras de montaña, buen café y mejor compañía.",
  },
  {
    month: "ABR",
    day: "26",
    title: "Costa Brava Classics",
    location: "Girona",
    type: "Ruta panorámica",
    description: "Curvas, mar y motos clásicas.",
  },
  {
    month: "MAY",
    day: "10",
    title: "The Distinguished Ride",
    location: "Barcelona",
    type: "Evento solidario",
    description: "Rodamos por una buena causa.",
  },
];

export default function UpcomingActivities() {
  return (
    <section
      className={styles.activitySection}
      aria-labelledby="home-activities"
    >
      <div className={shared.container}>
        <p className={styles.activityEyebrow}>Próximas actividades</p>
        <div className={styles.activityHeading}>
          <h2 id="home-activities" className={`${styles.heading} ${shared.heading}`}>
            Nos vemos en la carretera
          </h2>
          <Link className={styles.activityAgendaLink} to="/agenda">
            Ver toda la agenda
          </Link>
        </div>
        <div className={styles.activityGrid}>
          {upcomingActivities.map((activity) => (
            <article className={styles.activityCard} key={activity.title}>
              <div className={styles.activityThumbnail}>
                <p
                  className={styles.activityDate}
                  aria-label={`${activity.day} ${activity.month}`}
                >
                  <span>{activity.month}</span>
                  <span>{activity.day}</span>
                </p>
              </div>
              <div className={styles.activityContent}>
                <h3>{activity.title}</h3>
                <p className={styles.activityMeta}>
                  <span>
                    <span
                      className={styles.activityLocationIcon}
                      aria-hidden="true"
                    />
                    {activity.location}
                  </span>
                  <span>
                    <span
                      className={`${styles.activityTypeIcon} ${activity.type === "Evento solidario" ? styles.activityEventIcon : ""}`}
                      aria-hidden="true"
                    />
                    {activity.type}
                  </span>
                </p>
                <p className={styles.activityDescription}>
                  {activity.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
