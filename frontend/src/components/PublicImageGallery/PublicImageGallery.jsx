import { useQuery } from "@tanstack/react-query";
import { publicImagesOptions } from "./publicImages.js";
import PublicImage from "./PublicImage/PublicImage.jsx";
import styles from "./PublicImageGallery.module.css";

export default function PublicImageGallery({ resourceType, resourceId, name, preview = false, className }) {
  const query = useQuery(publicImagesOptions(resourceType, resourceId));
  const images = query.isError ? [] : query.data ?? [];
  if (preview) {
    const image = images.find(image => image.isPrimary) ?? images[0];
    return <PublicImage key={`${resourceType}:${resourceId}:${image?.fileId ?? "empty"}`} resourceType={resourceType} resourceId={resourceId} image={image} className={className}
      alt={`${image?.isPrimary ? "Imagen principal" : "Imagen"} de ${name}`} variant="thumbnail" />;
  }
  if (!images.length) return <PublicImage resourceType={resourceType} resourceId={resourceId} fallback="Imágenes no disponibles" />;
  return <ul className={styles.gallery} aria-label={`Imágenes de ${name}`}>
    {images.map((image, index) => <li key={`${resourceType}:${resourceId}:${image.fileId}`}><figure className={styles.figure}>
      <PublicImage resourceType={resourceType} resourceId={resourceId} image={image}
        alt={`${image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`} de ${name}`} />
      <figcaption>{image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`}</figcaption>
    </figure></li>)}
  </ul>;
}
