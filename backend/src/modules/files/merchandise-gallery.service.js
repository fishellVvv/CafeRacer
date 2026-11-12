import { replaceActivityGallery } from "./activity-gallery.service.js";

export const replaceMerchandiseGallery = (context, sid, id, images, proofSecret) =>
  replaceActivityGallery(context, sid, "merchandise", id, images, proofSecret);
