import shared from "../workspace.module.css";
import layout from "./ActivityDetails.module.css";

export default function UnavailableActivityField({ id, label, select = false, availability = false }) {
  return <div className={`${shared.field} ${layout.unavailable} ${availability ? layout.availability : ""}`}>
    <label htmlFor={id}>{label}</label>
    {select ? <select id={id} disabled value=""><option value="">—</option></select> : <input id={id} disabled value="" placeholder="—" readOnly />}
  </div>;
}
