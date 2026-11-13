import { HttpError } from "../../http/http-error.js";
import { verifyAssociationProof } from "./association-proof.js";
import { findImageFiles, listGalleryImages, replaceGalleryImages } from "./gallery.repository.js";

export async function applyGalleryUpdate(client, context, type, id, images, proofSecret, record, reusableFiles = new Set()) {
  const previous = await listGalleryImages(client, type, id);
  const existing = new Set(previous.map(image => image.fileId));
  const files = await findImageFiles(client, images.map(image => image.fileId));
  if (files.length !== images.length || files.some(file => file.fil_file_kind !== "image"))
    throw new HttpError(422, "Algún archivo no existe o no es una imagen válida.");
  for (const image of images) {
    if (!existing.has(image.fileId) && !reusableFiles.has(image.fileId) && !verifyAssociationProof(image.associationProof,
      { userId: context.id, fileId: image.fileId, kind: "image", targetType: type, targetId: id }, proofSecret))
      throw new HttpError(422, "No se ha acreditado la autorización para asociar una imagen.");
  }
  await replaceGalleryImages(client, type, id, images);
  const updated = await listGalleryImages(client, type, id);
  const changed = previous.length !== updated.length || previous.some((image, index) =>
    ["fileId", "isPrimary", "sortOrder"].some(key => image[key] !== updated[index][key]));
  if (changed) await record(client, context.id, id, { images: previous }, { images: updated });
  return { items: updated };
}
