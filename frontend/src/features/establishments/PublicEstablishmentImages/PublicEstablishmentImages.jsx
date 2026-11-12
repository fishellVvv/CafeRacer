import { useQuery } from "@tanstack/react-query";
import { publicImagesOptions } from "./publicImages.js";
import EstablishmentImage from "./EstablishmentImage/EstablishmentImage.jsx";
import styles from "./PublicEstablishmentImages.module.css";

export default function PublicEstablishmentImages({ establishment, preview = false, className }) {
  const query = useQuery(publicImagesOptions(establishment.id));
  const images = query.isError ? [] : query.data ?? [];
  if (preview) {
    const image = images.find(image => image.isPrimary) ?? images[0];
    return <EstablishmentImage key={`${establishment.id}:${image?.fileId ?? "empty"}`} establishmentId={establishment.id} image={image} className={className}
      alt={`${image?.isPrimary ? "Imagen principal" : "Imagen"} de ${establishment.tradeName}`} />;
  }
  if (!images.length) return <EstablishmentImage establishmentId={establishment.id} fallback="Imágenes no disponibles" />;
  return <ul className={styles.gallery} aria-label={`Imágenes de ${establishment.tradeName}`}>
    {images.map((image, index) => <li key={`${establishment.id}:${image.fileId}`}><figure className={styles.figure}>
      <EstablishmentImage establishmentId={establishment.id} image={image}
        alt={`${image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`} de ${establishment.tradeName}`} />
      <figcaption>{image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`}</figcaption>
    </figure></li>)}
  </ul>;
}
