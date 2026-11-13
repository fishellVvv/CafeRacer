import { HttpError } from "../../http/http-error.js";
import { validatePaginationQuery, validateId, validateEmptyQuery } from "../../http/validation.js";
import { listOperationRecords, getOperationRecord } from "./audit.service.js";

export async function getOperationRecords(req, res) {
  res.json(await listOperationRecords(validatePaginationQuery(req)));
}

export async function getOperationRecordDetail(req, res) {
  validateEmptyQuery(req);
  const record = await getOperationRecord(validateId(req.params.recordId, "recordId"));
  if (!record) throw new HttpError(404, "No se ha encontrado el registro solicitado.");
  res.json(record);
}
