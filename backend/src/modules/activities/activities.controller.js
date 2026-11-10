import { validateActivitiesQuery } from "./activities.validation.js";
import { HttpError } from "../../http/http-error.js";
import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";
import { listRoutePoints } from "../routes/routes.repository.js";
import { findPublishedEvent, findPublishedRide, listUpcomingActivities } from "./activities.repository.js";
import { toActivitySummary, toEventDetail, toRideDetail } from "./activities.mapper.js";

export async function listActivities(req, res) {
  const type = validateActivitiesQuery(req);
  const rows = await listUpcomingActivities(type);
  res.json({ items: rows.map(toActivitySummary) });
}

export async function getEvent(req, res) {
  const id = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  const event = await findPublishedEvent(id);
  if (!event) throw new HttpError(404, "No se ha encontrado la actividad solicitada.");
  res.json(toEventDetail(event));
}

export async function getOrganizedRide(req, res) {
  const id = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  const ride = await findPublishedRide(id);
  if (!ride) throw new HttpError(404, "No se ha encontrado la actividad solicitada.");
  res.json(toRideDetail(ride, await listRoutePoints(ride.rte_id)));
}
