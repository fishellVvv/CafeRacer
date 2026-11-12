import { replaceActivityGallery } from "./activity-gallery.service.js";

export const replaceRouteGallery = (context, sid, id, images, proofSecret) =>
  replaceActivityGallery(context, sid, "route", id, images, proofSecret);
