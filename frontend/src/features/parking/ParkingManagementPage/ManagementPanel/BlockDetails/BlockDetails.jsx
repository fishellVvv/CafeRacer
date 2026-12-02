import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { blockOptions } from "../../../parking.js";
import { useParkingAccess } from "../../../useParkingAccess.js";
import BlockForm from "../BlockForm/BlockForm.jsx";
import BlockCancellation from "../BlockCancellation/BlockCancellation.jsx";
import OccupancyIndicator from "../../../../../components/OccupancyIndicator/OccupancyIndicator.jsx";
import workbench from "../../../../management/workbench.module.css";
import styles from "../BlockForm/BlockForm.module.css";

export default function BlockDetails({ actor, establishmentId, blockId, onAccessError, onSaved, onInspect, onLockChange, onCancelLockChange, cancelLocked, saveLocked }) {
  const query = useQuery(blockOptions(actor.id, establishmentId, blockId));
  const [now, setNow] = useState(Date.now);
  const endsAt = query.data?.endsAt;
  useEffect(() => {
    if (!endsAt || now >= Date.parse(endsAt)) return;
    const delay = Date.parse(endsAt) - Date.now();
    if (delay <= 0) { const timer = setTimeout(() => setNow(Date.now()), 0); return () => clearTimeout(timer); }
    const timer = setTimeout(() => setNow(Date.now()), Math.min(delay, 2147483647));
    return () => clearTimeout(timer);
  }, [endsAt, now]);
  const denied = useParkingAccess(query.error, onAccessError);
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  if (query.isPending) return <p role="status">Cargando detalle del bloque…</p>;
  if (query.isError && (!cancelLocked || !query.data)) return <section className={workbench.panel}>
    <p role="alert">{query.error.status === 404 ? "El bloque no existe en este establecimiento. Puede haber sido reasignado." : "No se ha podido consultar el bloque."}</p>
    <button className={workbench.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></section>;
  const block = query.data;
  const readOnly = block.cancelled || now >= Date.parse(block.endsAt);
  const status = block.cancelled ? "Cancelado" : now >= Date.parse(block.endsAt) ? "Finalizado"
    : now >= Date.parse(block.startsAt) ? "En curso" : block.availablePlaces === 0 ? "Completo"
      : block.acceptingReservations ? "Plazas disponibles" : "No admite nuevas reservas";
  return <>
    <div className={styles.status}><span className={styles.statusLabel}>{status}</span><OccupancyIndicator capacity={block.capacity} availablePlaces={block.availablePlaces} /></div>
    <BlockForm key={JSON.stringify(block)} block={block} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError}
      onSaved={onSaved} onInspect={onInspect} onLockChange={onLockChange} disabled={cancelLocked} readOnly={readOnly}>
      {(!readOnly || cancelLocked) && <BlockCancellation block={block} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} disabled={saveLocked || readOnly}
        onLockChange={onCancelLockChange} onInspect={() => query.refetch()} />}
    </BlockForm>
  </>;
}
