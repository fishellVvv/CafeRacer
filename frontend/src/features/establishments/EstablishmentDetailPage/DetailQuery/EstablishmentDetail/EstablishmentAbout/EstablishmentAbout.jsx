import { useQuery } from "@tanstack/react-query";
import PhotoCarousel from "../../../../../../components/PhotoCarousel/PhotoCarousel.jsx";
import PublicImage from "../../../../../../components/PublicImageGallery/PublicImage/PublicImage.jsx";
import { publicImagesOptions } from "../../../../../../components/PublicImageGallery/publicImages.js";
import heading from "../../../../../../styles/sectionHeading.module.css";
import styles from "./EstablishmentAbout.module.css";

const listFormat = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

export default function EstablishmentAbout({ establishment }) {
  const { id, tradeName, services } = establishment;
  const { data, isError } = useQuery(publicImagesOptions("establishment", id));
  const images = isError ? [] : data ?? [];
  const primary = images.find(image => image.isPrimary);
  const orderedImages = primary ? [primary, ...images.filter(image => !image.isPrimary)] : images;
  const types = new Map(services.filter(service => service.available).map(({ type }) => [type.id, type.name]));
  const suffix = types.size ? `, con servicios como ${listFormat.format(types.values())}` : "";

  return (
    <section className={styles.about} aria-labelledby="sobre-local">
      <div>
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>El local</p>
          <h2 id="sobre-local" className={heading.sectionTitle}>Más que un café</h2>
        </div>
        <p className={styles.presentation}>
          En {tradeName} podrás disfrutar de la cultura de la moto en todas sus formas{suffix}.
        </p>
      </div>
      <PhotoCarousel label={`Imágenes de ${tradeName}`}>
        {orderedImages.map((image, index) => (
          <PublicImage key={image.fileId} resourceType="establishment" resourceId={id} image={image} variant="large"
            className={styles.image} alt={`${image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`} de ${tradeName}`} />
        ))}
      </PhotoCarousel>
    </section>
  );
}
