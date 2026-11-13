import { pool } from "../../db/pool.js";
import { HttpError } from "../../http/http-error.js";
import { lockAdministrativeContext, ProfileAuthenticationError } from "../users/users.service.js";
import { lockEstablishment } from "../establishments/establishments.repository.js";
import { recordRouteCreation, recordRouteUpdate, recordRoutePublication } from "../audit/audit.service.js";
import { insertRoute, lockManagedRoute, hasProtectedRide, updateManagedRoute, listRoutePoints, routeHasRides, replaceRoutePoints, setRoutePublication } from "./routes.repository.js";
import { toManagedRouteDetail } from "./routes.mapper.js";

export async function createRoute(context, sid, data, originId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const establishment = originId === null ? null : await lockEstablishment(client, originId);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (originId === null ? context.administrativeRole !== "general_administrator" :
      context.administrativeRole !== "establishment_manager" || context.managedEstablishmentId !== originId)
      throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
    if (originId !== null && !establishment) throw new HttpError(404, "No se ha encontrado el establecimiento solicitado.");
    const route = await insertRoute(client, data, originId);
    await recordRouteCreation(client, context.id, route.rte_id);
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return toManagedRouteDetail(route, []);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

const protectedFields = ["geographicArea", "approximateDistanceKm", "estimatedDurationMinutes", "difficulty", "routeType", "offroadPercentage"];

export async function editRoute(context, sid, id, changes, originId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    if (originId !== null) await lockEstablishment(client, originId);
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (originId === null ? context.administrativeRole !== "general_administrator" :
      context.administrativeRole !== "establishment_manager" || context.managedEstablishmentId !== originId)
      throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
    // Future ride association and confirmation operations must coordinate on this root.
    const route = await lockManagedRoute(client, id);
    if (!route || (originId !== null && route.rte_est_origin_id !== originId)) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
    if (originId !== null && route.rte_est_responsible_id !== originId) throw new HttpError(403, "No dispone de permisos para editar esta ruta.");
    const previous = toManagedRouteDetail(route, []), updated = { ...previous, ...changes };
    const changed = Object.keys(changes).filter(key => previous[key] !== updated[key]);
    if (changed.some(key => protectedFields.includes(key)) && await hasProtectedRide(client, id))
      throw new HttpError(409, "La ruta está protegida por reservas confirmadas de una salida no finalizada.");
    const saved = await updateManagedRoute(client, id, updated);
    const result = toManagedRouteDetail(saved, await listRoutePoints(id, client));
    const persistedChanges = Object.keys(changes).filter(key => previous[key] !== result[key]);
    if (persistedChanges.length) await recordRouteUpdate(client, context.id, id,
      Object.fromEntries(persistedChanges.map(key => [key, previous[key]])),
      Object.fromEntries(persistedChanges.map(key => [key, result[key]])));
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function replacePoints(context, sid, id, points) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    const route = await lockManagedRoute(client, id);
    if (!route) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
    if (context.administrativeRole !== "general_administrator" && !(context.administrativeRole === "establishment_manager" &&
      context.managedEstablishmentId !== null && route.rte_est_responsible_id === context.managedEstablishmentId))
      throw new HttpError(403, "No dispone de permisos para editar esta ruta.");
    const previousRows = await listRoutePoints(id, client), previous = toManagedRouteDetail(route, previousRows).points;
    const existingIds = new Set(previous.map(point => point.id));
    if (points.some(point => point.id && !existingIds.has(point.id))) throw new HttpError(422, "Algún punto no pertenece a esta ruta.");
    const establishments = [...new Set(points.map(point => point.establishmentId).filter(value => value !== null))];
    if (establishments.length) {
      const { rows } = await client.query("SELECT est_id FROM public.establishments WHERE est_id=ANY($1::bigint[])", [establishments]);
      if (rows.length !== establishments.length) throw new HttpError(422, "Algún establecimiento no existe.");
    }
    const sorted = [...points].sort((a,b) => a.sortOrder-b.sortOrder);
    const departures = sorted.filter(point => point.role === "departure"), arrivals = sorted.filter(point => point.role === "arrival");
    if (departures.length > 1 || arrivals.length > 1 ||
      ((route.rte_publication_status === "published" || await routeHasRides(client, id)) &&
       (departures.length !== 1 || arrivals.length !== 1 || sorted[0].role !== "departure" || sorted.at(-1).role !== "arrival")))
      throw new HttpError(422, "El recorrido no cumple las condiciones de salida y llegada.");
    const desired = sorted.map(point => ({ ...point, name: point.name ?? null }));
    const changed = desired.length !== previous.length || desired.some((point, index) => {
      const old = previous[index]; return !old || ["id","sortOrder","role","name","latitude","longitude","establishmentId"].some(key => point[key] !== old[key]);
    });
    if (changed && await hasProtectedRide(client, id)) throw new HttpError(409, "La ruta está protegida por reservas confirmadas de una salida no finalizada.");
    if (changed) await replaceRoutePoints(client, id, previousRows, sorted);
    const result = toManagedRouteDetail(route, await listRoutePoints(id, client)).points;
    if (changed) await recordRouteUpdate(client, context.id, id, { points: previous }, { points: result });
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function changeRoutePublication(context, sid, id, action) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const { validSession } = await lockAdministrativeContext(client, context, sid, context.id);
    if (context.administrativeRole !== "general_administrator") throw new HttpError(403, "No dispone de permisos para realizar esta operación.");
    const route = await lockManagedRoute(client, id);
    if (!route) throw new HttpError(404, "No se ha encontrado la ruta solicitada.");
    const publish = action === "publish";
    if (publish ? route.rte_publication_status === "published" : route.rte_publication_status !== "published")
      throw new HttpError(409, "La ruta no permite esta transición.");
    const points = await listRoutePoints(id, client);
    if (publish && (points.length < 2 || points[0].rpt_point_role !== "departure" || points.at(-1).rpt_point_role !== "arrival" ||
      points.filter(point => point.rpt_point_role === "departure").length !== 1 || points.filter(point => point.rpt_point_role === "arrival").length !== 1))
      throw new HttpError(409, "La ruta necesita un recorrido completo para publicarse.");
    const saved = await setRoutePublication(client, id, publish ? "published" : "withdrawn");
    await recordRoutePublication(client, context.id, id, action,
      { publicationStatus: route.rte_publication_status, responsibleEstablishmentId: route.rte_est_responsible_id },
      { publicationStatus: saved.rte_publication_status, responsibleEstablishmentId: saved.rte_est_responsible_id });
    if (!validSession()) throw new ProfileAuthenticationError();
    await client.query("COMMIT");
    return toManagedRouteDetail(saved, points);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
