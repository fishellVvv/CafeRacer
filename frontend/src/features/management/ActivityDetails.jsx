import { formatCompactTime } from "../parking/dates.js";
import membership from "../account/MembershipPage/MembershipPage.module.css";
import styles from "./ActivityDetails.module.css";

export default function ActivityDetails({ activity, status, mode, admin }) {
  const ride = activity.type === "ride";
  return <>
    <dl className={`${membership.details} ${styles.details}`}>
      <div><dt>Título</dt><dd>{activity.title}</dd></div>
      {!ride && <div><dt>Modalidad</dt><dd>{mode}</dd></div>}
      {ride && <><div><dt>Punto de encuentro</dt><dd>{activity.meetingPoint}</dd></div><div><dt>Ruta asociada</dt><dd>{activity.route.name}</dd></div></>}
      <div><dt>Inicio</dt><dd>{formatCompactTime(activity.startsAt)}</dd></div>
      <div><dt>Fin previsto</dt><dd>{formatCompactTime(activity.expectedEndAt)}</dd></div>
      {activity.accessMode !== "informational" && <>
        <div><dt>Apertura de inscripción</dt><dd>{formatCompactTime(activity.registrationStartsAt)}</dd></div>
        <div><dt>Cierre de inscripción</dt><dd>{formatCompactTime(activity.registrationEndsAt)}</dd></div>
        <div><dt>Capacidad</dt><dd>{activity.capacity}</dd></div><div><dt>Coste en créditos</dt><dd>{activity.creditCost}</dd></div>
      </>}
      {admin && <div><dt>Establecimiento de destino</dt><dd>{activity.establishmentName}</dd></div>}
      {ride && <div><dt>Condiciones de participación</dt><dd>{activity.participationConditions || "Sin indicar"}</dd></div>}
      <div><dt>Estado</dt><dd>{status} · {activity.cancelled ? (ride ? "Cancelada" : "Cancelado") : (ride ? "No cancelada" : "No cancelado")}</dd></div>
      {activity.accessMode !== "informational" && <div><dt>Plazas disponibles</dt><dd>{activity.availablePlaces}</dd></div>}
      <div className={styles.description}><dt>Descripción</dt><dd>{activity.description || "Sin indicar"}</dd></div>
    </dl>
  </>;
}
