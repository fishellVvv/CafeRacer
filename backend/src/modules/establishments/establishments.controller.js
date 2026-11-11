import { HttpError } from "../../http/http-error.js";
import { toEstablishmentSummary, toEstablishmentDetail } from "./establishments.mapper.js";
import { listActiveEstablishments, findEstablishment, listEstablishmentServices, listAdministrativeEstablishments, listServiceTypes } from "./establishments.repository.js";
import { validateEstablishmentId, validateEstablishmentsQuery, validateEstablishmentCreation, validateEstablishmentEdition, validateServiceBody,
  validateOperationalEdition, validateServiceAvailability } from "./establishments.validation.js";
import { createEstablishment, editEstablishment, saveEstablishmentService, getOperationalInfo, updateOperationalManagement, reactivateEstablishment, disableEstablishment } from "./establishments.service.js";
import { ProfileAuthenticationError } from "../users/users.service.js";
import { validateActivation } from "../users/users.validation.js";

export async function activateAdminEstablishment(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);
  validateActivation(req.body);
  try { res.json(await reactivateEstablishment(req.session.user, req.sessionID, id)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function deactivateAdminEstablishment(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);
  validateActivation(req.body);
  try { res.json(await disableEstablishment(req.session.user, req.sessionID, id)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function getOperational(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);
  res.json(await getOperationalInfo(id));
}

export async function patchOperational(req, res) {
  const id = validateEstablishmentId(req.params.id);
  const serviceId = req.params.serviceId === undefined ? null : validateEstablishmentId(req.params.serviceId, "serviceId");
  validateEstablishmentsQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const changes = serviceId === null ? validateOperationalEdition(req.body) : validateServiceAvailability(req.body);
  try { res.json(await updateOperationalManagement(req.session.user, req.sessionID, id, changes, serviceId)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function saveAdminService(req, res) {
  const id = validateEstablishmentId(req.params.id);
  const serviceId = req.params.serviceId === undefined ? null : validateEstablishmentId(req.params.serviceId, "serviceId");
  validateEstablishmentsQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateServiceBody(req.body, serviceId !== null);
  try { res.status(serviceId === null ? 201 : 200).json(await saveEstablishmentService(req.session.user, req.sessionID, id, data, serviceId)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function patchAdminEstablishment(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateEstablishmentEdition(req.body);
  try { res.json(await editEstablishment(req.session.user, req.sessionID, id, data)); }
  catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function postAdminEstablishment(req, res) {
  validateEstablishmentsQuery(req);
  if (!req.is("application/json")) throw new HttpError(415, "Se requiere contenido JSON.");
  const data = validateEstablishmentCreation(req.body);
  try {
    const result = await createEstablishment(req.session.user, req.sessionID, data);
    res.location(`/api/v1/admin/establishments/${result.id}`).status(201).json(result);
  } catch (error) {
    req.session = null;
    if (error instanceof ProfileAuthenticationError) throw new HttpError(401, "Se requiere una sesión autenticada válida.");
    throw error;
  }
}

export async function listAdminEstablishments(req, res) {
  validateEstablishmentsQuery(req);
  res.json({ items: await listAdministrativeEstablishments() });
}

export async function listAdminServiceTypes(req, res) {
  validateEstablishmentsQuery(req);
  res.json({ items: await listServiceTypes() });
}

export async function getAdminEstablishment(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);
  const establishment = await findEstablishment(id);
  if (!establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
  const services = await listEstablishmentServices(id);
  res.json({ ...toEstablishmentDetail(establishment, services, !establishment.est_active), active: establishment.est_active });
}

export async function listEstablishments(req, res) {
  validateEstablishmentsQuery(req);

  const rows = await listActiveEstablishments();
  res.json({ items: rows.map(toEstablishmentSummary) });
}

export async function getEstablishment(req, res) {
  const id = validateEstablishmentId(req.params.id);
  validateEstablishmentsQuery(req);

  const establishment = await findEstablishment(id, true);
  if (!establishment) {
    throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
  }

  const services = await listEstablishmentServices(id);
  res.json(toEstablishmentDetail(establishment, services));
}
