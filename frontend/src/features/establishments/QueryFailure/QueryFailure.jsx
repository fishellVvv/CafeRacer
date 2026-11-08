import styles from "./QueryFailure.module.css";

export default function QueryFailure({ heading: Heading, title, children, onRetry, retrying, className }) {
  return <div className={className}>
    <div role="alert" className={styles.message}>
      <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" />
      </svg>
      <div>
        <Heading className={styles.errorTitle}>{title}</Heading>
        <p>{children}</p>
      </div>
    </div>
    {onRetry && <button className={styles.retry} type="button" disabled={retrying} onClick={onRetry}>
      {retrying ? "Reintentando…" : "Reintentar"}
    </button>}
  </div>;
}
