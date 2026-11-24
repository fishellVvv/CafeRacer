import styles from "./PhotoSection.module.css";

export default function PhotoSection({ image, labelledBy, className, contentClassName, loading, fetchPriority, children }) {
  return (
    <section className={`${styles.surface} ${className}`} aria-labelledby={labelledBy}>
      <picture className={styles.picture}>
        <source
          media="(min-width: 48rem)"
          type="image/webp"
          srcSet={`${image.small} 1600w, ${image.medium} 2560w, ${image.large} 3840w`}
          sizes="100vw"
        />
        <img
          className={styles.image}
          alt=""
          src={image.small}
          style={{ objectPosition: image.position }}
          loading={loading}
          fetchPriority={fetchPriority}
          onError={event => { event.currentTarget.hidden = true; }}
          onLoad={event => { event.currentTarget.hidden = false; }}
        />
      </picture>
      <div className={`${styles.foreground} ${contentClassName}`}>{children}</div>
    </section>
  );
}
