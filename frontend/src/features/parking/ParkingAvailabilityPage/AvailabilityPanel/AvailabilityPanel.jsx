import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getEstablishments } from "../../../establishments/establishments.js";
import { availabilityOptions, preselectedEstablishment } from "../../parking.js";
import { todayInMadrid } from "../../dates.js";
import { useParkingAccess } from "../../useParkingAccess.js";
import ReservationPanel from "../ReservationPanel/ReservationPanel.jsx";
import SingleSelect from "../../../../components/SingleSelect/SingleSelect.jsx";
import actions from "../../../../styles/actionButtons.module.css";
import heading from "../../../../styles/sectionHeading.module.css";
import shared from "../../../workspace.module.css";
import styles from "../../parking.module.css";
import visual from "../ParkingAvailabilityPage.module.css";

export default function AvailabilityPanel({ actor, onAccessError, search }) {
  const [establishmentId, setEstablishment] = useState(preselectedEstablishment(search)), [date, setDate] = useState(todayInMadrid);
  const [revision, setRevision] = useState(0);
  const resetReview = () => setRevision(value => value + 1);
  const venues = useQuery({ queryKey: ["establishments", "list"], queryFn: getEstablishments, retry: false, staleTime: 60000, refetchOnWindowFocus: false });
  const valid = venues.isSuccess && venues.data.items.some(item => item.id === establishmentId) && /^\d{4}-\d{2}-\d{2}$/u.test(date);
  const blocks = useQuery({ ...availabilityOptions(actor.id, establishmentId, date), enabled: Boolean(valid) });
  const denied = useParkingAccess(blocks.error, onAccessError);
  const preselectionMissing = new URLSearchParams(search).has("establecimiento") && !preselectedEstablishment(search);
  return <div className={styles.stack}>
    {preselectionMissing && <p role="alert">El establecimiento del enlace no es válido. Selecciona uno del listado.</p>}
    {venues.isPending ? <p role="status">Cargando establecimientos…</p> : venues.isError ? <>
      <p role="alert" className={shared.error}>No se han podido cargar los establecimientos.</p>
      <button className={shared.secondary} onClick={() => venues.refetch()}>Reintentar establecimientos</button></>
      : !venues.data.items.length ? <p>No hay establecimientos activos disponibles.</p>
        : <div className={visual.filters}>
          <div className={visual.field}><span>Establecimiento</span>
            <SingleSelect label="Establecimiento" value={establishmentId} onChange={value => { setEstablishment(value); resetReview(); }}
              options={[{ value: "", label: "Selecciona un establecimiento" }, ...venues.data.items.map(item => ({ value: item.id, label: item.tradeName }))]} /></div>
          <div className={visual.field}><label htmlFor="parking-date">Fecha</label>
            <input id="parking-date" type="date" required value={date} onChange={event => { setDate(event.target.value); resetReview(); }} /></div>
          <button className={actions.secondary} disabled={!valid || blocks.isFetching} onClick={() => { resetReview(); void blocks.refetch(); }}>Actualizar disponibilidad</button>
        </div>}
    {venues.isSuccess && establishmentId && !venues.data.items.some(item => item.id === establishmentId) &&
      <p role="alert">El establecimiento seleccionado no está disponible. Elige otro establecimiento activo.</p>}
    {!valid ? <p>Selecciona un establecimiento activo y una fecha para consultar sus franjas.</p>
      : <section aria-labelledby="parking-slots" aria-busy={blocks.isFetching}>
        <div className={heading.sectionHeader}><p className={heading.linedEyebrow}>Aparcamiento</p>
          <h2 id="parking-slots" className={heading.sectionTitle}>Franjas disponibles</h2></div>
        {denied ? <p role="status">Actualizando el acceso…</p> : blocks.isPending || blocks.isFetching ? <p role="status">Consultando disponibilidad…</p>
          : blocks.isError ? <><p role="alert" className={shared.error}>{blocks.error.status === 404
            ? "El establecimiento ya no está disponible para esta consulta."
            : blocks.error.status === 400 ? "La fecha de consulta no es válida. Revisa el calendario."
              : "No se ha podido consultar la disponibilidad."}</p><button className={shared.secondary} onClick={() => blocks.refetch()}>Reintentar disponibilidad</button></>
            : !blocks.data.items.length ? <p>No hay bloques de aparcamiento para esta fecha.</p>
              : null}
      </section>}
    <ReservationPanel actor={actor} onAccessError={onAccessError} revision={revision} availabilityPending={blocks.isFetching}
      establishment={venues.data?.items.find(item => item.id === establishmentId)}
      blocks={valid && !denied && blocks.isSuccess && !blocks.isFetching ? blocks.data.items : []} />
  </div>;
}
