import { HttpError } from "../../http/http-error.js";
import { validateId, validateEmptyQuery } from "../../http/validation.js";
import { listOperationRecords, getOperationRecord } from "./audit.service.js";
import { validateOperationRecordsQuery } from "./audit.validation.js";

export async function getOperationRecords(req, res) {
  res.json(await listOperationRecords(validateOperationRecordsQuery(req)));
}

export async function getOperationRecordDetail(req, res) {
  validateEmptyQuery(req);
  const record = await getOperationRecord(validateId(req.params.recordId, "recordId"));
  if (!record) throw new HttpError(404, "No se ha encontrado el registro solicitado.");
  res.json(record);
}
