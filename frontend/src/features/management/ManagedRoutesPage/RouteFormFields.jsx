import { labels } from "../routeForm.js";
import shared from "../../workspace.module.css";
import styles from "./RouteFormFields.module.css";

export default function RouteFormFields({ values, onChange, prefix, disabled, fieldErrors = {}, management = false }) {
  const fields = ["name", "geographicArea", "routeType", "approximateDistanceKm", "estimatedDurationMinutes", "offroadPercentage", "difficulty", "shortDescription", "fullDescription"];
  return <fieldset className={styles.grid} disabled={disabled}><legend>{prefix === "route" ? "Datos de la ruta" : "Datos generales"}</legend>
    {fields.map(key => {
      const label = labels[key] ?? (key === "difficulty" ? "Dificultad" : "Tipo de recorrido");
      return <div className={`${shared.field} ${key === "name" ? styles.name : ["shortDescription", "fullDescription"].includes(key) ? styles.description : ""}`} key={key}>
      <label htmlFor={`${prefix}-${key === "routeType" && !management ? "type" : key}`}>{label}</label>
      {key === "difficulty" || key === "routeType"
        ? <select id={`${prefix}-${key === "routeType" && !management ? "type" : key}`} value={values[key]} required aria-invalid={Boolean(fieldErrors[key])} aria-describedby={fieldErrors[key] ? `${prefix}-${key}-error` : undefined} onChange={event => onChange(key, event.target.value)}>
          <option value="">Selecciona</option>{(key === "difficulty" ? [["easy", "Fácil"], ["medium", "Media"], ["difficult", "Difícil"]] : [["linear", "Lineal"], ["circular", "Circular"]]).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        : ["shortDescription", "fullDescription"].includes(key)
          ? <textarea id={`${prefix}-${key}`} rows={key === "shortDescription" ? 2 : 3} value={values[key]} aria-invalid={Boolean(fieldErrors[key])} aria-describedby={fieldErrors[key] ? `${prefix}-${key}-error` : undefined} onChange={event => onChange(key, event.target.value)} />
          : <input id={`${prefix}-${key}`} value={values[key]} required={key === "name"} aria-invalid={Boolean(fieldErrors[key])} aria-describedby={fieldErrors[key] ? `${prefix}-${key}-error` : undefined} onChange={event => onChange(key, event.target.value)} />}
      {fieldErrors[key] && <p id={`${prefix}-${key}-error`} className={shared.fieldError}>{fieldErrors[key]}</p>}
    </div>; })}
  </fieldset>;
}
