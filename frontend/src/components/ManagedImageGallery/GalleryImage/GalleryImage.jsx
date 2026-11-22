import { useState } from "react";
import { imageContentUrl } from "../../../features/imageGalleries.js";
import styles from "../ManagedImageGallery.module.css";

export default function GalleryImage({ image, resourceType, resourceId, label, position }) {
  const [failed, setFailed] = useState(false);
  const alt = `${image.isPrimary ? "Imagen principal" : `Imagen ${position}`} ${label} ${resourceId}`;
  return failed ? <div className={styles.placeholder} role="img" aria-label={`${alt}. Fotografía no disponible`}>Fotografía no disponible</div>
    : <img className={styles.image} width="640" height="480" alt={alt}
      src={imageContentUrl(image.fileId, resourceType, resourceId, "thumbnail")} onError={() => setFailed(true)} />;
}
