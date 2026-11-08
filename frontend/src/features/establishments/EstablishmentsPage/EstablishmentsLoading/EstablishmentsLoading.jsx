import cardStyles from "../EstablishmentCard.module.css";
import styles from "../../skeleton.module.css";

export default function EstablishmentsLoading() {
  return (
    <div className={cardStyles.card} aria-hidden="true">
      <div className={cardStyles.imagePlaceholder} />
      <div className={cardStyles.information}>
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
      </div>
    </div>
  );
}
