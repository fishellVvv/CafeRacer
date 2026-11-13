import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import PublicImageGallery from "../../components/PublicImageGallery/PublicImageGallery.jsx";
import RouteFacts from "../routes/RouteFacts.jsx";
import RoutePoints from "../routes/RoutePoints.jsx";
import GpxDownload from "../routes/GpxDownload/GpxDownload.jsx";
import EventReservation from "./EventReservation.jsx";
import { formatActivityTime, getActivity } from "./activities.js";
import styles from "./activities.module.css";

const access = { informational: "Informativo", registered_users: "Usuarios registrados", active_members: "Socios con membresía activa" };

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
  const reservable = visible && (type === "ride" || visible.accessMode !== "informational");
  return <div className={styles.page}>
    <title>{visible ? `${visible.title} · CafeRacer` : "Actividad · CafeRacer"}</title>
    <Link className={styles.link} to="/agenda">← Volver a agenda</Link>
    <p role="status">{isPending ? "Cargando actividad…" : isFetching ? "Actualizando actividad…" : ""}</p>
    <div aria-busy={isFetching}>
      {isError && <QueryFailure heading={visible ? "h2" : "h1"}
        title={error.status === 404 ? "Actividad no disponible" : error.status === 400 ? "Dirección de actividad no válida" : "No se ha podido cargar la actividad"}
        onRetry={terminal ? undefined : refetch} retrying={isFetching}>
        {terminal ? "Comprueba el enlace o vuelve a la agenda." : visible
          ? "No se ha podido actualizar. La información anterior puede haber cambiado." : "Inténtalo de nuevo para consultar la actividad."}
      </QueryFailure>}
      {visible && <article>
        <header className={styles.introduction}>
          <p className={styles.eyebrow}>{type === "event" ? "Evento" : "Salida organizada"}</p>
          <h1>{visible.title}</h1>
          {visible.cancelled && <p className={styles.badge}>Actividad cancelada</p>}
          {ended && <p className={styles.badge}>Actividad finalizada</p>}
        </header>
        <PublicImageGallery resourceType={type} resourceId={visible.id} name={visible.title} />
        <section aria-labelledby="activity-information"><h2 id="activity-information">Información</h2>
          {visible.description && <p className={styles.description}>{visible.description}</p>}
          <dl className={styles.facts}>
            <div><dt>Establecimiento organizador</dt><dd><Link to={`/establecimientos/${visible.establishmentId}`}>{visible.establishmentName}</Link></dd></div>
            <div><dt>Inicio</dt><dd><time dateTime={visible.startsAt}>{formatActivityTime(visible.startsAt)}</time></dd></div>
            <div><dt>Fin previsto</dt><dd><time dateTime={visible.expectedEndAt}>{formatActivityTime(visible.expectedEndAt)}</time></dd></div>
            {type === "event" && <div><dt>Modalidad de acceso</dt><dd>{access[visible.accessMode]}</dd></div>}
            {type === "ride" && <div><dt>Punto de encuentro</dt><dd>{visible.meetingPoint}</dd></div>}
          </dl>
        </section>
        {visible.participationConditions && <section aria-labelledby="conditions"><h2 id="conditions">Condiciones de participación</h2>
          <p className={styles.description}>{visible.participationConditions}</p></section>}
        {reservable && <section aria-labelledby="registration"><h2 id="registration">Condiciones de inscripción</h2>
          {type === "ride" && <p>La participación requiere una cuenta y membresía activa, incluso si la salida es gratuita.</p>}
          <dl className={styles.facts}>
            <div><dt>Capacidad</dt><dd>{visible.capacity}</dd></div>
            <div><dt>Coste</dt><dd>{visible.creditCost} créditos</dd></div>
            <div><dt>Plazas disponibles</dt><dd>{visible.availablePlaces}</dd></div>
            <div><dt>Inscripción desde</dt><dd><time dateTime={visible.registrationStartsAt}>{formatActivityTime(visible.registrationStartsAt)}</time></dd></div>
            <div><dt>Inscripción hasta</dt><dd><time dateTime={visible.registrationEndsAt}>{formatActivityTime(visible.registrationEndsAt)}</time></dd></div>
          </dl>
          <EventReservation key={`${type}:${visible.id}`} event={visible} now={now} type={type} />
        </section>}
        {type === "ride" && <section aria-labelledby="ride-route"><h2 id="ride-route">Recorrido · {visible.route.name}</h2>
          {visible.route.shortDescription && <p className={styles.description}>{visible.route.shortDescription}</p>}
          {visible.route.fullDescription && <p className={styles.description}>{visible.route.fullDescription}</p>}
          <RouteFacts route={visible.route} />
          <h3>Puntos del recorrido</h3><RoutePoints points={visible.route.points} />
          <GpxDownload key={`ride:${visible.id}`} resourceType="ride" resourceId={visible.id} hasGpx={visible.route.hasGpx} />
        </section>}
      </article>}
    </div>
  </div>;
}
