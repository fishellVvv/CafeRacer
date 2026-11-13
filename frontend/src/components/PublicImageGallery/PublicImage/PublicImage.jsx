import { useState } from "react";
import styles from "../PublicImageGallery.module.css";

export default function PublicImage({ resourceType, resourceId, image, alt, fallback = "Sin imagen", className = "" }) {
  const [failed, setFailed] = useState(false);
  return <div className={`${styles.frame} ${className}`}>
    {image && !failed ? <img className={styles.image} width="640" height="480" alt={alt}
      src={`/api/v1/images/${image.fileId}/content?resourceType=${resourceType}&resourceId=${resourceId}`}
      onError={() => setFailed(true)} /> : <span>{fallback}</span>}
  </div>;
}
