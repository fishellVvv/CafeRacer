import PublicImageGallery from "../../../components/PublicImageGallery/PublicImageGallery.jsx";

export default function PublicEstablishmentImages({ establishment, preview = false, className }) {
  return <PublicImageGallery resourceType="establishment" resourceId={establishment.id} name={establishment.tradeName}
    preview={preview} className={className} />;
}
