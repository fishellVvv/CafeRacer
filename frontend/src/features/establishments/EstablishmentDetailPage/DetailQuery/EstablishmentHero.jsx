import { useQuery } from "@tanstack/react-query";
import PhotoHero from "../../../../components/PhotoHero/PhotoHero.jsx";
import { publicImagesOptions } from "../../../../components/PublicImageGallery/publicImages.js";
import { imageContentUrl } from "../../../imageGalleries.js";

export default function EstablishmentHero({ establishment, backLink }) {
  const { data, isError } = useQuery(publicImagesOptions("establishment", establishment.id));
  const primary = isError ? undefined : data?.find(image => image.isPrimary);
  const image = primary && {
    src: imageContentUrl(primary.fileId, "establishment", establishment.id, "large"),
    position: "center",
  };

  return (
    <PhotoHero
      image={image}
      title={establishment.tradeName}
      titleId="establecimiento-titulo"
      introduction={establishment.description}
      beforeTitle={backLink}
    />
  );
}
