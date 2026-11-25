import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import { PhotoDetailIntro, RouteSections } from "../routes/RouteSections.jsx";
import detail from "../establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentDetail.module.css";
import heading from "../../styles/sectionHeading.module.css";
import routeStyles from "../routes/RouteDetailPage.module.css";
import EventReservation from "./EventReservation.jsx";
import { formatDetailActivityTime, getActivity } from "./activities.js";
import styles from "./activities.module.css";

const access = { informational: "Informativo", registered_users: "Usuarios registrados", active_members: "Socios con membresía activa" };

function ActivityContent({ activity, type, now, ended }) {
  const isRide = type === "ride";
  const reservable = isRide || activity.accessMode !== "informational";
  const facts = [
    [isRide ? "Salida" : "Inicio", <time dateTime={activity.startsAt}>{formatDetailActivityTime(activity.startsAt)}</time>],
    [isRide ? "Regreso previsto" : "Fin previsto", <time dateTime={activity.expectedEndAt}>{formatDetailActivityTime(activity.expectedEndAt)}</time>],
    ["Establecimiento organizador", <Link className={styles.rideEstablishmentLink} to={`/establecimientos/${activity.establishmentId}`}>{activity.establishmentName}</Link>],
    isRide ? ["Punto de encuentro", activity.meetingPoint] : ["Modalidad de acceso", access[activity.accessMode]],
  ];
  const registrationFacts = reservable ? [
    ["Plazas disponibles", `${activity.availablePlaces}/${activity.capacity}`], ["Coste", `${activity.creditCost} créditos`],
    ["Inscripción desde", <time dateTime={activity.registrationStartsAt}>{formatDetailActivityTime(activity.registrationStartsAt)}</time>],
    ["Inscripción hasta", <time dateTime={activity.registrationEndsAt}>{formatDetailActivityTime(activity.registrationEndsAt)}</time>],
  ] : [];
  return <>
    <PhotoDetailIntro resourceType={type} resourceId={activity.id} name={activity.title} introduction={activity.description}
      description={activity.description} eyebrow={activity.establishmentName} backTo="/agenda" backLabel="Volver a agenda"
      sectionEyebrow={isRide ? "Descubre la salida" : "Descubre el evento"} sectionTitle={isRide ? "La salida" : "El evento"} />
    <section className={`${detail.container} ${detail.section}`} aria-labelledby="ride-information">
      <div className={`${heading.sectionHeader} ${styles.rideSectionHeader}`}><p className={heading.linedEyebrow}>Participación y reserva</p>
        <h2 className={heading.sectionTitle} id="ride-information">{isRide ? "Datos de la salida" : "Datos del evento"}</h2></div>
      {activity.cancelled && <p className={styles.badge}>Actividad cancelada</p>}
      {ended && <p className={styles.badge}>Actividad finalizada</p>}
      <div className={styles.rideFacts}>
        {[facts, ...(reservable ? [registrationFacts] : [])].map((column, index) => <dl className={styles.rideFactsColumn} key={index}>
          {column.map(([label, value]) => <div className={`${routeStyles.fact} ${styles.rideFact}`} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>)}
      </div>
      {reservable && <div className={styles.rideParticipation}>
        <EventReservation key={`${type}:${activity.id}`} event={activity} now={now} type={type} />
        {isRide && activity.participationConditions && <div className={styles.rideConditions}><h3>Condiciones de participación</h3><p className={routeStyles.description}>{activity.participationConditions}</p></div>}
      </div>}
    </section>
    {isRide && <RouteSections route={activity.route} resourceType="ride" resourceId={activity.id} />}
  </>;
}

export default function ActivityDetailPage({ type }) {
  const [now, setNow] = useState(Date.now);
  const { eventoId, salidaId } = useParams(), id = type === "event" ? eventoId : salidaId;
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["activities", type, id], queryFn: ({ signal }) => getActivity(type, id, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  const visible = terminal ? undefined : data;
  const endsAt = visible?.expectedEndAt, registrationStartsAt = visible?.registrationStartsAt, registrationEndsAt = visible?.registrationEndsAt;
  useEffect(() => {
    if (!endsAt) return undefined;
    let timer;
    function schedule() {
      const deadlines = [endsAt, registrationStartsAt, registrationEndsAt].filter(Boolean).map(Date.parse);
      const remaining = deadlines.map(deadline => deadline - Date.now()).filter(value => value > 0);
      if (remaining.length) timer = setTimeout(() => { setNow(Date.now()); schedule(); }, Math.min(...remaining, 2147483647));
    }
    schedule();
    return () => clearTimeout(timer);
  }, [endsAt, registrationStartsAt, registrationEndsAt]);
  const ended = visible && Date.parse(visible.expectedEndAt) <= now;
  return <div>
    <title>{visible ? `${visible.title} · CafeRacer` : "Actividad · CafeRacer"}</title>
    {!visible && <Link className={styles.link} to="/agenda">← Volver a agenda</Link>}
    <p role="status" className={detail.container}>{isPending ? "Cargando actividad…" : isFetching ? "Actualizando actividad…" : ""}</p>
    <div aria-busy={isFetching}>
      {isError && <QueryFailure heading={visible ? "h2" : "h1"}
        title={error.status === 404 ? "Actividad no disponible" : error.status === 400 ? "Dirección de actividad no válida" : "No se ha podido cargar la actividad"}
        onRetry={terminal ? undefined : refetch} retrying={isFetching}>
        {terminal ? "Comprueba el enlace o vuelve a la agenda." : visible
          ? "No se ha podido actualizar. La información anterior puede haber cambiado." : "Inténtalo de nuevo para consultar la actividad."}
      </QueryFailure>}
      {visible && <ActivityContent key={`${type}:${visible.id}`} activity={visible} type={type} now={now} ended={ended} />}
    </div>
  </div>;
}
