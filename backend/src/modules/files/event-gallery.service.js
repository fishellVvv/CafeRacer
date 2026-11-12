import { replaceActivityGallery } from "./activity-gallery.service.js";

export const replaceEventGallery = (context, sid, id, images, proofSecret) =>
  replaceActivityGallery(context, sid, "event", id, images, proofSecret);
