import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { ownParkingReservationsOptions, ownReservationDetailOptions } from "../../parking/reservations.js";
import CancellationAction from "../../reservations/CancellationAction.jsx";
import styles from "../CreditsPage/CreditsPage.module.css";
import buttons from "../accountButtons.module.css";
import reservationStyles from "./ReservationsPage.module.css";
import AccountDialog from "../AccountDialog.jsx";

const compactDate = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Madrid" });
const labels = { parking: "Aparcamiento", event: "Evento", ride: "Salida organizada" };
const compactTime = value => <time dateTime={value}>{compactDate.format(new Date(value)).replace(", ", " ")}</time>;

export default function ReservationsPage() {
  const user = useOutletContext();
  return <ReservationsPanel key={user.id} user={user} />;
}

function ReservationsPanel({ user }) {
  const client = useQueryClient(), [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const [cancellationLocked, setCancellationLocked] = useState(false);
  const opener = useRef(null), listContainer = useRef(null);
  const list = useQuery(ownParkingReservationsOptions(user.id, page));
  const detail = useQuery({ ...ownReservationDetailOptions(user.id, selected), enabled: selected !== null });
  const session = client.getQueryData(sessionKey), unauthorized = list.error?.status === 401 || detail.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id)
      void replaceSession(client, anonymousSession, { expected: session });
  }, [unauthorized, session, user.id, client]);
  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.panel}>
    <div ref={listContainer} tabIndex={-1} aria-busy={list.isFetching}>
      {list.isPending || list.isFetching ? <p role="status">Cargando tus reservas…</p>
        : list.isError ? <><p role="alert" className={styles.error}>No se han podido consultar tus reservas. Vuelve a intentarlo.</p>
          <button type="button" className={styles.button} onClick={() => list.refetch()}>Reintentar reservas</button></>
          : !list.data.items.length ? <p>{page === 1 ? "Todavía no tienes reservas." : "No hay reservas en esta página."}</p>
            : <ul className={styles.movements} aria-label="Reservas propias">{list.data.items.map(item => <li key={item.id} className={`${styles.movement} ${reservationStyles.row}`}>
              <div className={reservationStyles.identity}>
              <p>Reserva: Nº{item.id.padStart(3, "0")} · <span className={item.status === "confirmed" ? styles.confirmed : styles.cancelled}>{item.status === "confirmed" ? "Confirmada" : "Cancelada"}</span></p>
              <h2 className={styles.concept}>{labels[item.resourceType]}{item.resourceTitle ? ` · ${item.resourceTitle}` : ""}</h2>
              </div>
              <p>{compactTime(item.startsAt)} – {compactTime(item.endsAt)}</p>
              <p>Créditos consumidos: {item.creditsSpent}</p>
              <button type="button" className={reservationStyles.detail} aria-label={`Ver detalle de la reserva ${item.id}`} onClick={event => { opener.current = event.currentTarget; setSelected(item.id); }}>Ver detalle</button>
            </li>)}</ul>}
    </div>
    <nav className={styles.pagination} aria-label="Paginación de reservas">
      <button type="button" className={styles.pageArrow} aria-label="Anterior" disabled={page === 1 || list.isFetching} onClick={() => { setSelected(null); setPage(page - 1); }}>&lt;</button>
      <span role="status">Página {page}</span>
      <button type="button" className={styles.pageArrow} aria-label="Siguiente" disabled={list.isFetching || list.isError || !list.data?.pagination.hasNextPage} onClick={() => { setSelected(null); setPage(page + 1); }}>&gt;</button>
    </nav>
    {selected !== null && <AccountDialog title={`Reserva Nº${selected.padStart(3, "0")}`} titleId="reservation-detail" opener={opener} fallbackFocus={listContainer}
      pending={cancellationLocked} onClose={() => { if (!cancellationLocked) setSelected(null); }}>
      <div aria-busy={detail.isFetching}>
      {detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError
        ? <><p role="alert" className={styles.error}>{detail.error?.status === 404 ? "La reserva no está disponible." : "No se ha podido consultar el detalle."}</p>
          {detail.error?.status !== 404 && <button type="button" className={styles.button} onClick={() => detail.refetch()}>Reintentar detalle</button>}</>
        : <><p className={`${reservationStyles.detailStatus} ${detail.data.status === "confirmed" ? styles.confirmed : styles.cancelled}`}>{detail.data.status === "confirmed" ? "Confirmada" : "Cancelada"}</p>
          <dl className={reservationStyles.detailFacts}>
            <div><dt>Tipo de reserva</dt><dd>{labels[detail.data.resourceType]}</dd></div>
            {detail.data.resourceTitle && <div><dt>Recurso</dt><dd>{detail.data.resourceTitle}</dd></div>}
            <div><dt>Inicio</dt><dd>{compactTime(detail.data.startsAt)}</dd></div>
            <div><dt>Finalización</dt><dd>{compactTime(detail.data.endsAt)}</dd></div>
            <div><dt>Créditos consumidos</dt><dd>{detail.data.creditsSpent}</dd></div>
            <div><dt>Confirmada el</dt><dd>{compactTime(detail.data.confirmedAt)}</dd></div>
            {detail.data.cancelledAt && <div><dt>Cancelada el</dt><dd>{compactTime(detail.data.cancelledAt)}</dd></div>}
          </dl>
          <p className={reservationStyles.cancellationInfo}>{detail.data.canCancel ? "Se encuentra dentro del plazo de cancelación." : "No se encuentra disponible para cancelación voluntaria."}</p></>}
      {detail.data && <div className={reservationStyles.actions}><CancellationAction key={detail.data.id} reservation={detail.data} actor={user} readError={detail.isError} onInspect={() => detail.refetch()} buttonStyles={buttons} inlineReview onBlockingChange={setCancellationLocked} /></div>}
      </div>
    </AccountDialog>}
  </div>;
}
