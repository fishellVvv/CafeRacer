import { replaceActivityGallery } from "./activity-gallery.service.js";

export const replaceEstablishmentGallery = (context, sid, id, images, proofSecret) =>
  replaceActivityGallery(context, sid, "establishment", id, images, proofSecret);
