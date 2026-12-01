import { validateActivation } from "../users/users.validation.js";
import { isSessionContext } from "../auth/auth.service.js";
import { findSessionUser } from "../users/users.repository.js";
import { requireEstablishmentManagement } from "../../middleware/authorization.js";
import { cancelManagedActivity, changeActivityPublication, editManagedRide, createManagedRide, saveManagedEvent } from "./activities.service.js";

import { ProfileAuthenticationError } from "../users/users.service.js";

import { validateActivitiesQuery, validateManagedActivitiesQuery, validateEventInput, validateRideInput } from "./activities.validation.js";

import { HttpError } from "../../http/http-error.js";

import { validateId, validateStrictEmptyQuery } from "../../http/validation.js";

import { listRoutePoints } from "../routes/routes.repository.js";

import { listManagedRides, findManagedRide, listManagedEvents, findManagedEvent, findPublishedEvent, findPublishedRide, listUpcomingActivities } from "./activities.repository.js";

import { toManagedRideDetail, toManagedActivitySummary, toManagedEventDetail, toActivitySummary, toEventDetail, toRideDetail } from "./activities.mapper.js";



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



export async function listPrivateEvents(req, res) {

  const establishmentId = validateId(req.params.id);

  const query = validateManagedActivitiesQuery(req);
  const rows = await listManagedEvents(establishmentId, query);
  res.json({ items: rows.slice(0, query.pageSize).map(toManagedActivitySummary), pagination: { page: query.page, pageSize: query.pageSize, hasNextPage: rows.length > query.pageSize } });

}

export async function getPrivateEvent(req, res) {

  const establishmentId = validateId(req.params.id), eventId = validateId(req.params.eventId, "eventId");

  validateStrictEmptyQuery(req);

  const event = await findManagedEvent(establishmentId, eventId);

  if (!event) throw new HttpError(404, "No se ha encontrado el evento solicitado.");

  res.json(toManagedEventDetail(event));

}

export async function mutatePrivateEvent(req, res) {

  const establishmentId = validateId(req.params.id);

  const eventId = req.params.eventId === undefined ? null : validateId(req.params.eventId, "eventId");

  validateStrictEmptyQuery(req);

  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");

  const input = validateEventInput(req.body, eventId !== null);

  try {

    const result = await saveManagedEvent(req.session.user, req.sessionID, establishmentId, eventId, input);

    if (eventId === null) return res.location(`/api/v1/establishments/${establishmentId}/events/${result.id}`).status(201).json(result);

    res.json(result);

  } catch (error) {

    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }

    throw error;

  }

}


export async function requireEventManagement(req, res, next) {
  if (isSessionContext(req.session?.user)) {
    const user = await findSessionUser(req.session.user.id);
    if (user && !user.usr_active) throw new HttpError(403, "La cuenta no está activa.");
  }
  return requireEstablishmentManagement(req, res, next);
}

export async function listPrivateRides(req, res) {
  const establishmentId = validateId(req.params.id);
  const query = validateManagedActivitiesQuery(req);
  const rows = await listManagedRides(establishmentId, query);
  res.json({ items: rows.slice(0, query.pageSize).map(toManagedActivitySummary), pagination: { page: query.page, pageSize: query.pageSize, hasNextPage: rows.length > query.pageSize } });
}

export async function getPrivateRide(req, res) {
  const establishmentId = validateId(req.params.id), rideId = validateId(req.params.rideId, "rideId");
  validateStrictEmptyQuery(req);
  const ride = await findManagedRide(establishmentId, rideId);
  if (!ride) throw new HttpError(404, "No se ha encontrado la salida solicitada.");
  res.json(toManagedRideDetail(ride, await listRoutePoints(ride.rte_id)));
}

export async function postPrivateRide(req, res) {
  const establishmentId = validateId(req.params.id);
  validateStrictEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateRideInput(req.body);
  try {
    const result = await createManagedRide(req.session.user, req.sessionID, establishmentId, data);
    res.location(`/api/v1/establishments/${establishmentId}/organized-rides/${result.id}`).status(201).json(result);
  } catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function patchPrivateRide(req, res) {
  const establishmentId = validateId(req.params.id), rideId = validateId(req.params.rideId, "rideId");
  validateStrictEmptyQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateRideInput(req.body, true);
  try { res.json(await editManagedRide(req.session.user, req.sessionID, establishmentId, rideId, data)); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function changePrivateActivityPublication(req, res) {
  const establishmentId = validateId(req.params.id);
  const type = req.params.eventId === undefined ? "ride" : "event";
  const id = validateId(req.params.eventId ?? req.params.rideId, type === "event" ? "eventId" : "rideId");
  validateStrictEmptyQuery(req);
  if ((Number(req.headers["content-length"] || 0) > 0 || req.headers["transfer-encoding"]) && !req.is("application/json"))
    throw new HttpError(415, "Se requiere contenido JSON.");
  validateActivation(req.body);
  const action = req.route.path.endsWith("/publish") ? "publish" : "withdraw";
  try { res.json(await changeActivityPublication(req.session.user, req.sessionID, establishmentId, id, type, action)); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}

export async function cancelPrivateActivity(req, res) {
  const establishmentId = validateId(req.params.id);
  const type = req.params.eventId === undefined ? "ride" : "event";
  const id = validateId(req.params.eventId ?? req.params.rideId, type === "event" ? "eventId" : "rideId");
  validateStrictEmptyQuery(req);
  if ((Number(req.headers["content-length"] || 0) > 0 || req.headers["transfer-encoding"]) && !req.is("application/json"))
    throw new HttpError(415, "Se requiere contenido JSON.");
  validateActivation(req.body);
  try { res.json(await cancelManagedActivity(req.session.user, req.sessionID, establishmentId, id, type)); }
  catch (error) {
    if (error instanceof ProfileAuthenticationError) { req.session = null; throw new HttpError(401, "Se requiere una sesión autenticada válida."); }
    throw error;
  }
}
