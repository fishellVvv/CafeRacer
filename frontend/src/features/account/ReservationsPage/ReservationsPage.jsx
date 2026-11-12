import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { ownParkingReservationsOptions, ownReservationDetailOptions } from "../../parking/reservations.js";
import CancellationAction from "../../reservations/CancellationAction.jsx";
import styles from "../CreditsPage/CreditsPage.module.css";

const date = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });
const labels = { parking: "Aparcamiento", event: "Evento", ride: "Salida organizada" };
const time = value => <time dateTime={value}>{date.format(new Date(value))}</time>;

export default function ReservationsPage() {
  const user = useOutletContext();
  return <ReservationsPanel key={user.id} user={user} />;
}

function ReservationsPanel({ user }) {
  const client = useQueryClient(), [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const list = useQuery(ownParkingReservationsOptions(user.id, page));
  const detail = useQuery({ ...ownReservationDetailOptions(user.id, selected), enabled: selected !== null });
  const session = client.getQueryData(sessionKey), unauthorized = list.error?.status === 401 || detail.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id)
      void replaceSession(client, anonymousSession, { expected: session });
  }, [unauthorized, session, user.id, client]);
  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  return <section className={styles.panel} aria-labelledby="reservations-title">
    <h2 id="reservations-title" className={styles.title}>Mis reservas</h2>
    <p>Consulta tus reservas confirmadas y canceladas.</p>
    <div aria-busy={list.isFetching}>
      {list.isPending || list.isFetching ? <p role="status">Cargando tus reservas…</p>
        : list.isError ? <><p role="alert" className={styles.error}>No se han podido consultar tus reservas. Vuelve a intentarlo.</p>
          <button type="button" className={styles.button} onClick={() => list.refetch()}>Reintentar reservas</button></>
          : !list.data.items.length ? <p>{page === 1 ? "Todavía no tienes reservas." : "No hay reservas en esta página."}</p>
            : <ul className={styles.movements} aria-label="Reservas propias">{list.data.items.map(item => <li key={item.id} className={styles.movement}>
              <h3 className={styles.concept}>{labels[item.resourceType]}{item.resourceTitle ? ` · ${item.resourceTitle}` : ""}</h3>
              <p>Reserva {item.id} · {item.status === "confirmed" ? "Confirmada" : "Cancelada"}</p>
              <p>Desde {time(item.startsAt)} hasta {time(item.endsAt)}</p>
              <p>Créditos consumidos: {item.creditsSpent}</p>
              <button type="button" className={styles.button} onClick={() => setSelected(item.id)}>Ver detalle de la reserva {item.id}</button>
            </li>)}</ul>}
    </div>
    <nav className={styles.pagination} aria-label="Paginación de reservas">
      <button type="button" className={styles.button} disabled={page === 1 || list.isFetching} onClick={() => { setSelected(null); setPage(page - 1); }}>Anterior</button>
      <span role="status">Página {page}</span>
      <button type="button" className={styles.button} disabled={list.isFetching || list.isError || !list.data?.pagination.hasNextPage} onClick={() => { setSelected(null); setPage(page + 1); }}>Siguiente</button>
    </nav>
    {selected !== null && <section aria-labelledby="reservation-detail" aria-busy={detail.isFetching}>
      <h3 id="reservation-detail" className={styles.subtitle}>Detalle de la reserva {selected}</h3>
      {detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError
        ? <><p role="alert" className={styles.error}>{detail.error?.status === 404 ? "La reserva no está disponible." : "No se ha podido consultar el detalle."}</p>
          {detail.error?.status !== 404 && <button type="button" className={styles.button} onClick={() => detail.refetch()}>Reintentar detalle</button>}</>
        : <><p>{labels[detail.data.resourceType]}{detail.data.resourceTitle ? ` · ${detail.data.resourceTitle}` : ""}</p>
          <p>{detail.data.status === "confirmed" ? "Confirmada" : "Cancelada"} · Créditos consumidos: {detail.data.creditsSpent}</p>
          <p>Desde {time(detail.data.startsAt)} hasta {time(detail.data.endsAt)}</p>
          <p>Confirmada el {time(detail.data.confirmedAt)}</p>
          {detail.data.cancelledAt && <p>Cancelada el {time(detail.data.cancelledAt)}</p>}
          <p>{detail.data.canCancel ? "Se encuentra dentro del plazo de cancelación." : "No se encuentra disponible para cancelación voluntaria."}</p></>}
      {detail.data && <CancellationAction key={detail.data.id} reservation={detail.data} actor={user} readError={detail.isError} onInspect={() => detail.refetch()} />}
      <button type="button" className={styles.button} onClick={() => setSelected(null)}>Cerrar detalle</button>
    </section>}
  </section>;
}
