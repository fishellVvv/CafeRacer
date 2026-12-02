import ManagedImageGallery from "../../../../components/ManagedImageGallery/ManagedImageGallery.jsx";

export default function MerchandiseGallery({ product, actor, disabled, onLockChange, onAccessError }) {
  return <ManagedImageGallery actor={actor} resourceType="merchandise" resourceId={product.id} disabled={disabled} directEditor directEditorButton
    onLockChange={onLockChange} onAccessError={onAccessError} />;
}
