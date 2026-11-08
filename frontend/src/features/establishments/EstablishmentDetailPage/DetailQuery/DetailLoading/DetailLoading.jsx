import shared from "../../../skeleton.module.css";
import styles from "../detail-state.module.css";

export default function DetailLoading() {
  return <div className={styles.screen}>
    <h1 className={styles.heading}>Ficha del establecimiento</h1>
    <div className={styles.skeleton} aria-hidden="true">
      <div className={shared.skeletonLine} /><div className={shared.skeletonLine} />
      <div className={styles.placeholder} />
    </div>
  </div>;
}
