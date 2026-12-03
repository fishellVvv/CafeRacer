import { useId } from "react";
import { roleLabels } from "./users.js";
import styles from "../../workspace.module.css";

export default function AdminUserFilters({ value, disabled }) {
  const id = useId();
  return <>
    <div className={styles.field}>
      <label htmlFor={id + "-search"}>Buscar</label>
      <input id={id + "-search"} type="search" value={value.search} disabled={disabled} onChange={event => value.onSearch(event.target.value)} />
    </div>
    <div className={styles.field}>
      <label htmlFor={id + "-role"}>Rol administrativo</label>
      <select id={id + "-role"} value={value.role} disabled={disabled} onChange={event => value.onRole(event.target.value)}>
        <option value="">Todos</option>
        {Object.entries(roleLabels).map(([role, label]) => <option key={role} value={role || "none"}>{label}</option>)}
      </select>
    </div>
    <div className={styles.field}>
      <label htmlFor={id + "-status"}>Estado</label>
      <select id={id + "-status"} value={value.status} disabled={disabled} onChange={event => value.onStatus(event.target.value)}>
        <option value="">Todos</option>
        <option value="active">Activas</option>
        <option value="inactive">Inactivas</option>
      </select>
    </div>
  </>;
}
