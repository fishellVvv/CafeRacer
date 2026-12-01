import styles from "./ActivityDetails.module.css";

export default function ActivityStatusFields({ activity, published, cancelled, onPublished, onCancelled, disabled, creating = false, children }) {
  return <fieldset className={styles.statusControls} disabled={disabled}>
    <legend>Estado de la actividad</legend>
    {children}
    {activity.type === "ride" && <label><input type="checkbox" checked disabled readOnly /> Exclusivo para socios</label>}
    <label><input type="checkbox" checked={published} disabled={creating || (activity.cancelled && !published)} onChange={event => onPublished(event.target.checked)} /> Publicado</label>
    <label><input type="checkbox" checked={cancelled} disabled={creating || activity.cancelled} onChange={event => onCancelled(event.target.checked)} /> Cancelado</label>
  </fieldset>;
}
