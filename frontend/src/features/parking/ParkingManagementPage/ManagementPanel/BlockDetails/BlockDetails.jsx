import workbench from "../../../../management/workbench.module.css";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { blockOptions } from "../../../parking.js";
import { useParkingAccess } from "../../../useParkingAccess.js";
import ParkingBlock from "../../../ParkingBlock/ParkingBlock.jsx";
import BlockForm from "../BlockForm/BlockForm.jsx";
import BlockCancellation from "../BlockCancellation/BlockCancellation.jsx";

export default function BlockDetails({ actor, establishmentId, blockId, onAccessError, onSaved, onInspect, onLockChange, onCancelLockChange, cancelLocked }) {
  const query = useQuery(blockOptions(actor.id, establishmentId, blockId)), [editing, setEditing] = useState(false);
  const denied = useParkingAccess(query.error, onAccessError);
  if (denied) return <p role="status">Actualizando el acceso…</p>;
  if (query.isPending) return <p role="status">Cargando detalle del bloque…</p>;
  if (query.isError && (!cancelLocked || !query.data)) return <section className={workbench.panel}><h2 className={workbench.subtitle}>Detalle del bloque</h2>
    <p role="alert">{query.error.status === 404 ? "El bloque no existe en este establecimiento. Puede haber sido reasignado." : "No se ha podido consultar el bloque."}</p>
    <button className={workbench.secondary} onClick={() => query.refetch()}>Reintentar detalle</button></section>;
  if (editing) return <BlockForm key={JSON.stringify(query.data)} block={query.data} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError}
    onSaved={async (block, source) => { await onSaved(block, source); setEditing(false); }} onInspect={onInspect} onLockChange={onLockChange} onClose={() => setEditing(false)} />;
  return <section className={workbench.panel} aria-labelledby="parking-block-detail">
    <h2 className={workbench.subtitle} id="parking-block-detail">Detalle del bloque {blockId}</h2>
    <ParkingBlock key={query.dataUpdatedAt} block={query.data} />
    {query.data.cancelled ? <p>Este bloque está cancelado y conserva su historial. No puede editarse.</p>
      : <><button className={workbench.button} disabled={cancelLocked} onClick={() => setEditing(true)}>Editar bloque</button>
        <BlockCancellation block={query.data} actor={actor} establishmentId={establishmentId} onAccessError={onAccessError}
          onLockChange={onCancelLockChange} onInspect={() => query.refetch()} /></>}
  </section>;
}
