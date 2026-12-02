import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { isIdentifier } from "../../../auth/auth.js";
import { blocksOptions } from "../../parking.js";
import { useParkingAccess } from "../../useParkingAccess.js";
import ParkingManagementContext from "../../ParkingManagementContext/ParkingManagementContext.jsx";
import ParkingBlockRow from "../../ParkingBlockRow/ParkingBlockRow.jsx";
import useParkingBlockDialog from "../../ParkingBlockDialog/useParkingBlockDialog.jsx";
import workbench from "../../../management/workbench.module.css";
import shared from "../../../workspace.module.css";
import styles from "../../parking.module.css";
import filtersStyle from "../../../management/ActivityFilters.module.css";

export default function ManagementPanel({ actor, establishmentId, onAccessError }) {
  const location = useLocation();
  const [status, setStatus] = useState(""), [period, setPeriod] = useState(""), [now, setNow] = useState(Date.now);
  const { open, dialog, feedback, locked } = useParkingBlockDialog({ actor, establishmentId, onAccessError,
    initialSelection: isIdentifier(location.state?.blockId) ? location.state.blockId : null });
  const query = useQuery(blocksOptions(actor.id, establishmentId)), denied = useParkingAccess(query.error, onAccessError);
  useEffect(() => {
    if (!period || !query.data) return;
    const next = query.data.items.reduce((nearest, block) => [Date.parse(block.startsAt), Date.parse(block.endsAt)]
      .reduce((current, time) => time > now ? Math.min(current, time) : current, nearest), Infinity);
    if (!Number.isFinite(next)) return;
    const delay = Math.max(0, next - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), Math.min(delay, 2147483647));
    return () => clearTimeout(timer);
  }, [period, query.data, now]);
  const items = query.data?.items.filter(block => {
    if (status === "active" && block.cancelled) return false;
    if (status === "cancelled" && !block.cancelled) return false;
    const start = Date.parse(block.startsAt), end = Date.parse(block.endsAt);
    return !period || (period === "upcoming" && now < start) || (period === "ongoing" && now >= start && now < end) || (period === "ended" && now >= end);
  });
  return <div className={`${shared.content} ${styles.stack}`}>
    {feedback && <p role="status" className={shared.success}>{feedback}</p>}
    <section aria-label="Bloques del establecimiento" aria-busy={query.isFetching}>
      {denied ? <p role="status">Actualizando el acceso…</p> : query.isPending || query.isFetching ? <p role="status">Cargando bloques…</p>
        : query.isError ? <><p role="alert" className={shared.error}>{query.error.status === 404 ? "No se ha encontrado el establecimiento." : "No se han podido cargar los bloques."}</p>
          <button className={workbench.secondary} onClick={() => query.refetch()}>Reintentar bloques</button></>
          : <><div className={filtersStyle.toolbar}>
              <div className={shared.field}><label htmlFor="parking-status">Estado</label><select id="parking-status" value={status} onChange={event => setStatus(event.target.value)}>
                <option value="">Todos</option><option value="active">No cancelados</option><option value="cancelled">Cancelados</option>
              </select></div>
              <div className={shared.field}><label htmlFor="parking-period">Periodo</label><select id="parking-period" value={period} onChange={event => { setNow(Date.now()); setPeriod(event.target.value); }}>
                <option value="">Todos</option><option value="upcoming">Próximos</option><option value="ongoing">En curso</option><option value="ended">Finalizados</option>
              </select></div>
              <div className={filtersStyle.create}><button className={workbench.button} disabled={locked} onClick={event => open("new", event)}>Crear nuevo</button></div>
            </div>
            {!items.length ? <p>{status || period ? "No hay resultados para estos filtros." : "No hay bloques registrados para este establecimiento."}</p>
            : <ul className={styles.blocks} aria-label="Bloques del establecimiento">{items.map(block => <li key={block.id}>
              <ParkingBlockRow block={block} disabled={locked} onSelect={event => open(block.id, event)} />
            </li>)}</ul>}
          </>}
    </section>
    {!locked && actor.administrativeRole !== "establishment_manager" && <ParkingManagementContext actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} />}
    {dialog}
  </div>;
}
