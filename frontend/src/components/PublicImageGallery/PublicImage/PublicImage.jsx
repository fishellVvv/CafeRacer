import { useState } from "react";
import { imageContentUrl } from "../../../features/imageGalleries.js";
import styles from "../PublicImageGallery.module.css";

export default function PublicImage({ resourceType, resourceId, image, alt, fallback = "Sin imagen", className = "", variant }) {
  const [failed, setFailed] = useState(false);
  return <div className={`${styles.frame} ${className}`}>
    {image && !failed ? <img className={styles.image} width="640" height="480" alt={alt}
      src={imageContentUrl(image.fileId, resourceType, resourceId, variant)}
      onError={() => setFailed(true)} /> : <span>{fallback}</span>}
  </div>;
}
