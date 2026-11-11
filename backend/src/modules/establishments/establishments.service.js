import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { authorizeEstablishmentManagement } from "../../middleware/authorization.js";
import { insertEstablishmentCreditAccount } from "../credits/credits.repository.js";
import { recordEstablishmentCreation, recordEstablishmentUpdate, recordEstablishmentServiceChange, recordEstablishmentActivation, recordEstablishmentDeactivation } from "../audit/audit.service.js";
import { findEstablishment, insertEstablishment, insertInitialService, listEstablishmentServices, lockEstablishment, updateEstablishment,
  findEstablishmentService, updateEstablishmentService, updateOperationalInfo, updateServiceAvailability, activateEstablishment,
  hasUnfinishedConfirmedReservations, deactivateEstablishment } from "./establishments.repository.js";
import { toEstablishmentDetail, toEstablishmentService, toOperationalInfo } from "./establishments.mapper.js";

export async function disableEstablishment(context, sid, id) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    // Confirmation takes FOR SHARE on this same root before validating the resource.
    const row = await lockEstablishment(client, id);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (!row) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    if (!row.est_active) throw new HttpError(409, "El establecimiento ya está inactivo.");
    if (await hasUnfinishedConfirmedReservations(client, id)) {
      throw new HttpError(409, "El establecimiento tiene reservas confirmadas de servicios no finalizados.");
    }
    await deactivateEstablishment(client, id);
    await recordEstablishmentDeactivation(client, context.id, id);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return { active: false };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function reactivateEstablishment(context, sid, id) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const row = await lockEstablishment(client, id);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (!row) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    if (row.est_active) throw new HttpError(409, "El establecimiento ya está activo.");
    if (row.est_latitude === null || row.est_longitude === null) throw new HttpError(409, "El establecimiento necesita coordenadas para activarse.");
    await activateEstablishment(client, id);
    await recordEstablishmentActivation(client, context.id, id);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return { active: true };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function getOperationalInfo(id) {
  const row = await findEstablishment(id);
  if (!row) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
  return toOperationalInfo(row, await listEstablishmentServices(id));
}

export async function updateOperationalManagement(context, sid, id, changes, serviceId = null) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const row = await lockEstablishment(client, id);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    authorizeEstablishmentManagement(context, id);
    if (!row) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    let result;
    if (serviceId === null) {
      const before = { ...toEstablishmentDetail(row, [], !row.est_active), active: row.est_active };
      await updateOperationalInfo(client, id, { ...before, ...changes });
      const updated = await findEstablishment(id, false, client);
      const after = { ...toEstablishmentDetail(updated, [], !updated.est_active), active: updated.est_active };
      result = toOperationalInfo(updated, await listEstablishmentServices(id, client));
      await recordEstablishmentUpdate(client, context.id, before, after);
    } else {
      const service = await findEstablishmentService(client, id, serviceId, true);
      if (!service) throw new HttpError(404, "No se ha encontrado el servicio solicitado.");
      const before = toEstablishmentService(service);
      await updateServiceAvailability(client, id, serviceId, changes.available);
      result = toEstablishmentService(await findEstablishmentService(client, id, serviceId));
      await recordEstablishmentServiceChange(client, context.id, id, before, result);
    }
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function saveEstablishmentService(context, sid, establishmentId, data, serviceId = null) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const establishment = await lockEstablishment(client, establishmentId);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (!establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    let before = null;
    if (serviceId !== null) {
      const row = await findEstablishmentService(client, establishmentId, serviceId, true);
      if (!row) throw new HttpError(404, "No se ha encontrado el servicio solicitado.");
      before = toEstablishmentService(row);
      const merged = { typeId: before.type.id, name: before.name, description: before.description, available: before.available, ...data };
      if (!await updateEstablishmentService(client, establishmentId, serviceId, merged)) throw invalidServiceType();
    } else {
      serviceId = await insertInitialService(client, establishmentId, data);
      if (!serviceId) throw invalidServiceType();
    }
    const result = toEstablishmentService(await findEstablishmentService(client, establishmentId, serviceId));
    await recordEstablishmentServiceChange(client, context.id, establishmentId, before, result);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

function invalidServiceType() {
  return new HttpError(422, "El tipo de servicio no existe.", {
    errors: [{ source: "body", field: "/typeId", code: "invalid_value", detail: "Debe indicar un tipo existente." }],
  });
}

const editableFields = ["tradeName", "address", "description", "latitude", "longitude", "openingHours", "contactPhone", "contactEmail", "operationalNotices"];

export async function editEstablishment(context, sid, id, changes) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const row = await lockEstablishment(client, id);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (!row) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    const before = { ...toEstablishmentDetail(row, [], !row.est_active), active: row.est_active };
    const data = { ...before, ...changes };
    if ((data.latitude === null) !== (data.longitude === null) || (data.active && data.latitude === null)) {
      throw new HttpError(422, "Las coordenadas del establecimiento no son coherentes.", {
        errors: [{ source: "body", field: "/latitude", code: "invalid_value", detail: "Las coordenadas deben estar ambas presentes o ambas ausentes; son obligatorias si el establecimiento está activo." }],
      });
    }
    await updateEstablishment(client, id, data);
    const updated = await findEstablishment(id, false, client);
    const result = { ...toEstablishmentDetail(updated, await listEstablishmentServices(id, client), !updated.est_active), active: updated.est_active };
    if (editableFields.some(field => before[field] !== result[field])) await recordEstablishmentUpdate(client, context.id, before, result);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function createEstablishment(context, sid, data) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    const id = await insertEstablishment(client, data);
    await insertEstablishmentCreditAccount(client, id);
    for (const [index, service] of (data.services ?? []).entries()) {
      if (!await insertInitialService(client, id, service)) throw new HttpError(422, "El tipo de servicio no existe.", {
        errors: [{ source: "body", field: `/services/${index}/typeId`, code: "invalid_value", detail: "Debe indicar un tipo existente." }],
      });
    }
    const row = await findEstablishment(id, false, client);
    const result = { ...toEstablishmentDetail(row, await listEstablishmentServices(id, client), !row.est_active), active: row.est_active };
    await recordEstablishmentCreation(client, context.id, id);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}
