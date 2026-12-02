import { useState } from "react";
import styles from "../ManagedImageGallery.module.css";

export default function GalleryImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  return failed || !src
    ? <span className={styles.placeholder} role={alt ? "img" : undefined}
      aria-label={alt ? `${alt}. Fotografía no disponible` : undefined}>Fotografía no disponible</span>
    : <img src={src} alt={alt} onError={() => setFailed(true)} />;
}
