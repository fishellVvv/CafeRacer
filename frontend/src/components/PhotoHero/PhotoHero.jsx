import PhotoSection from "../PhotoSection/PhotoSection.jsx";
import styles from "./PhotoHero.module.css";

export default function PhotoHero({ image, title, titleId, titleLang, introduction, beforeTitle, children, className, titleTabIndex }) {
  return (
    <PhotoSection image={image} labelledBy={titleId} className={`${styles.hero} ${className ?? ""}`} contentClassName={styles.content} fetchPriority="high">
      {beforeTitle && <div className={styles.beforeTitle}>{beforeTitle}</div>}
      <h1 id={titleId} className={styles.title} lang={titleLang} tabIndex={titleTabIndex}>{title}</h1>
      {introduction != null && <p className={styles.introduction}>{introduction}</p>}
      {children}
    </PhotoSection>
  );
}
