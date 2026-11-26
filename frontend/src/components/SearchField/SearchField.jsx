import styles from "./SearchField.module.css";

export default function SearchField({ label, value, onChange }) {
  return <span className={styles.field}>
    <input type="search" aria-label={label} value={value} onChange={event => onChange(event.target.value)} />
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></svg>
  </span>;
}
