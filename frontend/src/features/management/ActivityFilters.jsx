import { useId } from "react";
import shared from "../workspace.module.css";
import styles from "./ActivityFilters.module.css";

export default function ActivityFilters({ filters, onChange, kind, create }) {
  const id = useId();
  const feminine = kind === "salida";
  return <div className={styles.toolbar}>
      <div className={shared.field}><label htmlFor={`${id}-name`}>Buscar por nombre</label><input id={`${id}-name`} type="search" value={filters.name} onChange={event => onChange({ ...filters, name: event.target.value })} /></div>
      <div className={shared.field}><label htmlFor={`${id}-status`}>Estado</label><select id={`${id}-status`} value={filters.status} onChange={event => onChange({ ...filters, status: event.target.value })}>
        <option value="">Todos</option><option value="unpublished">{feminine ? "No publicada" : "No publicado"}</option><option value="published">{feminine ? "Publicada" : "Publicado"}</option><option value="withdrawn">{feminine ? "Retirada" : "Retirado"}</option><option value="cancelled">{feminine ? "Cancelada" : "Cancelado"}</option>
      </select></div>
      <div className={shared.field}><label htmlFor={`${id}-period`}>Periodo</label><select id={`${id}-period`} value={filters.period} onChange={event => onChange({ ...filters, period: event.target.value })}>
        <option value="">Todos</option><option value="upcoming">Próximos</option><option value="past">Pasados</option>
      </select></div>
      <div className={styles.create}>{create}</div>
    </div>;
}
