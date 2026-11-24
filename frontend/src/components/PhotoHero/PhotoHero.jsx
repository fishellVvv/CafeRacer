import PhotoSection from "../PhotoSection/PhotoSection.jsx";
import styles from "./PhotoHero.module.css";

export default function PhotoHero({ image, title, titleId, titleLang, introduction, children }) {
  return (
    <PhotoSection image={image} labelledBy={titleId} className={styles.hero} contentClassName={styles.content} fetchPriority="high">
      <h1 id={titleId} className={styles.title} lang={titleLang}>{title}</h1>
      <p className={styles.introduction}>{introduction}</p>
      {children}
    </PhotoSection>
  );
}
