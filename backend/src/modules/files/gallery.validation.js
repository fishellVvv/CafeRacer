import { z } from "zod";
import { idSchema } from "../../http/validation.js";
import { HttpError } from "../../http/http-error.js";

const gallerySchema = z.strictObject({ images: z.array(z.strictObject({
  fileId: idSchema, isPrimary: z.boolean(), sortOrder: z.number().int().min(0).max(2147483647),
  associationProof: z.string().max(2048).optional(),
})) });

export function validateGallery(body) {
  const result = gallerySchema.safeParse(body);
  if (!result.success) throw new HttpError(422, "La galería no es válida.");
  const images = result.data.images;
  if (new Set(images.map(image => image.fileId)).size !== images.length)
    throw new HttpError(409, "No se puede repetir un archivo en la galería.");
  if (new Set(images.map(image => image.sortOrder)).size !== images.length || images.filter(image => image.isPrimary).length > 1)
    throw new HttpError(422, "Las posiciones y la imagen principal deben ser únicas.");
  return images;
}
