import { useState } from "react";
import styles from "../ManagedImageGallery.module.css";

export default function GalleryImage({ image, resourceType, resourceId, position }) {
  const [failed, setFailed] = useState(false);
  const alt = `${image.isPrimary ? "Imagen principal" : `Imagen ${position}`} ${resourceType === "route" ? "de la ruta" : "del establecimiento"} ${resourceId}`;
  return failed ? <div className={styles.placeholder} role="img" aria-label={`${alt}. Fotografía no disponible`}>Fotografía no disponible</div>
    : <img className={styles.image} width="640" height="480" alt={alt}
      src={`/api/v1/images/${image.fileId}/content?resourceType=${resourceType}&resourceId=${resourceId}`} onError={() => setFailed(true)} />;
}
