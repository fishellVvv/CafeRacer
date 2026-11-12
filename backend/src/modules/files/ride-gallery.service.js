import { replaceActivityGallery } from "./activity-gallery.service.js";

export const replaceRideGallery = (context, sid, id, images, proofSecret) =>
  replaceActivityGallery(context, sid, "ride", id, images, proofSecret);
