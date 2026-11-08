import layout from "../EstablishmentCardLayout.module.css";
import styles from "../../skeleton.module.css";

export default function EstablishmentsLoading() {
  return (
    <div className={layout.card} aria-hidden="true">
      <div className={layout.imagePlaceholder} />
      <div className={layout.information}>
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
      </div>
    </div>
  );
}
