import { useState } from "react";
import { imageContentUrl } from "../../imageGalleries.js";
import styles from "../merchandise.module.css";

export default function MerchandiseImage({ productId, fileId, alt, variant }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={styles.placeholder} role="img" aria-label={`${alt}. Fotografía no disponible`}>Fotografía no disponible</div>;
  return <img className={styles.image} width="640" height="480" alt={alt}
    src={imageContentUrl(fileId, "merchandise", productId, variant)}
    onError={() => setFailed(true)} />;
}
