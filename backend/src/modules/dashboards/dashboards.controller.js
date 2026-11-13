import { validateEmptyQuery, validateId } from "../../http/validation.js";
import { establishmentDashboard, adminDashboard } from "./dashboards.service.js";

export async function getEstablishmentDashboard(req, res) {
  validateEmptyQuery(req);
  res.json(await establishmentDashboard(validateId(req.params.id)));
}
export async function getAdminDashboard(req, res) {
  validateEmptyQuery(req);
  res.json(await adminDashboard());
}
