import styles from "../account/CreditsPage/CreditsPage.module.css";

export default function ActivityPagination({ page, onChange, query, label, disabled = false }) {
  return <nav className={styles.pagination} aria-label={label}>
    <button type="button" className={styles.pageArrow} aria-label="Anterior" disabled={disabled || page === 1 || query.isFetching} onClick={() => onChange(page - 1)}>&lt;</button>
    <span>Página {page}</span>
    <button type="button" className={styles.pageArrow} aria-label="Siguiente" disabled={disabled || query.isFetching || query.isError || !query.data?.pagination.hasNextPage} onClick={() => onChange(page + 1)}>&gt;</button>
  </nav>;
}
