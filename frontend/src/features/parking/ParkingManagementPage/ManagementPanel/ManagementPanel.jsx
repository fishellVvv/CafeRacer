import workbench from "../../../management/workbench.module.css";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useBlocker, useLocation, useNavigate } from "react-router";
import { isIdentifier } from "../../../auth/auth.js";
import { sessionKey } from "../../../auth/session.js";
import { blocksOptions, parkingKey } from "../../parking.js";
import { useParkingAccess } from "../../useParkingAccess.js";
import ParkingBlock from "../../ParkingBlock/ParkingBlock.jsx";
import ParkingManagementContext from "../../ParkingManagementContext/ParkingManagementContext.jsx";
import BlockDetails from "./BlockDetails/BlockDetails.jsx";
import BlockForm from "./BlockForm/BlockForm.jsx";
import shared from "../../../workspace.module.css";
import styles from "../../parking.module.css";
import OccupancyIndicator from "../../../../components/OccupancyIndicator/OccupancyIndicator.jsx";
import { useNotification } from "../../../../app/NotificationProvider/useNotification.js";

export default function ManagementPanel({ actor, establishmentId, onAccessError }) {
  const notify = useNotification();
  const client = useQueryClient(), location = useLocation(), navigate = useNavigate();
  const [selection, setSelection] = useState(isIdentifier(location.state?.blockId) ? location.state.blockId : null);
  const [feedback, setFeedback] = useState(null), [locked, setLocked] = useState(false), [cancelLocked, setCancelLocked] = useState(false);
  const blocker = useBlocker(cancelLocked);
  useEffect(() => {
    if (!cancelLocked) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [cancelLocked]);
  const query = useQuery(blocksOptions(actor.id, establishmentId)), denied = useParkingAccess(query.error, onAccessError);
  async function saved(block, source) {
    await client.invalidateQueries({ queryKey: parkingKey(actor.id) });
    if (client.getQueryData(sessionKey) !== source) return;
    if (block.establishmentId !== establishmentId) {
      notify?.({ type: "success", message: "Bloque guardado." });
      navigate(`/gestion/establecimientos/${block.establishmentId}/aparcamiento`, { replace: true, state: { blockId: block.id } });
    } else { notify?.({ type: "success", message: "Bloque guardado." }); setSelection(block.id); }
  }
  async function inspect() {
    await client.invalidateQueries({ queryKey: parkingKey(actor.id) });
    setSelection(null); setFeedback("Consulta el listado y el detalle antes de decidir una nueva operación. El envío anterior no se repetirá automáticamente.");
  }
  return <div className={`${shared.content} ${styles.stack}`}>
    {blocker.state === "blocked" && <section role="dialog" aria-label="Operación pendiente" className={shared.confirmation}>
      <p>Comprueba el resultado de la operación antes de abandonar esta pantalla.</p>
      <button type="button" className={workbench.secondary} onClick={() => blocker.reset()}>Continuar aquí</button>
    </section>}
    <p><Link to={`/aparcamiento?establecimiento=${establishmentId}`}>Disponibilidad del establecimiento</Link></p>
    {feedback && <p role="status" className={shared.success}>{feedback}</p>}
    <div className={shared.layout}>
      <section className={workbench.panel} aria-labelledby="parking-block-list" aria-busy={query.isFetching}>
        <h2 id="parking-block-list" className={workbench.subtitle}>Listado de bloques</h2>
        {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending || query.isFetching ? <p role="status">Cargando bloques…</p>
          : query.isError ? <><p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se han podido cargar los bloques."}</p>
            <button className={workbench.secondary} onClick={() => query.refetch()}>Reintentar bloques</button></>
            : <><div className={shared.actions}>
              <button className={workbench.button} disabled={locked || cancelLocked} onClick={() => { setSelection("new"); setFeedback(null); }}>Crear bloque</button>
              <button className={workbench.secondary} disabled={locked || cancelLocked} onClick={() => query.refetch()}>Actualizar bloques</button></div>
            {!query.data.items.length ? <p>No hay bloques registrados para este establecimiento.</p>
              : <ul className={styles.blocks} aria-label="Bloques del establecimiento">{query.data.items.map(block => <li key={block.id} className={workbench.row}>
                <ParkingBlock key={query.dataUpdatedAt} block={block} />
                <OccupancyIndicator capacity={block.capacity} availablePlaces={block.availablePlaces} />
                <button className={workbench.secondary} disabled={locked || cancelLocked} aria-pressed={selection === block.id}
                  onClick={() => { setSelection(block.id); setFeedback(null); }} aria-label={`Consultar bloque ${block.id}`}>Consultar bloque {block.id}</button>
              </li>)}</ul>}</>}
      </section>
      {selection === "new" ? <BlockForm key="new" actor={actor} establishmentId={establishmentId} onAccessError={onAccessError}
        onSaved={saved} onInspect={inspect} onLockChange={setLocked} onClose={() => setSelection(null)} />
        : selection ? <BlockDetails key={selection} actor={actor} establishmentId={establishmentId} blockId={selection} onAccessError={onAccessError}
          onSaved={saved} onInspect={inspect} onLockChange={setLocked} onCancelLockChange={setCancelLocked} cancelLocked={cancelLocked} />
          : <aside className={workbench.panel}><h2 className={workbench.subtitle}>Detalle del bloque</h2><p>Selecciona un bloque para consultar sus datos o crea uno nuevo.</p></aside>}
    </div>
    {!locked && !cancelLocked && <ParkingManagementContext actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} />}
  </div>;
}
