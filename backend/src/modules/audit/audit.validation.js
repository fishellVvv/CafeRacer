import { z } from "zod";
import { paginationSchema, validatePaginationQuery } from "../../http/validation.js";
import { operationRecordResourceTypes } from "./audit.repository.js";

const date = z.iso.date().refine(value => !value.startsWith("0000-"));
const listQuerySchema = paginationSchema.extend({
  responsible: z.string().trim().min(1).refine(value => !value.includes("\0")).optional(),
  operationType: z.enum(["create", "update", "activate", "deactivate", "set_role", "clear_role",
    "set_manager", "clear_manager", "confirm_membership", "publish", "withdraw", "cancel",
    "credit_increase", "credit_decrease", "promotional_transfer"]).optional(),
  resourceType: z.enum(operationRecordResourceTypes).optional(),
  period: z.enum(["today", "last7", "last30"]).optional(),
  from: date.optional(),
  to: date.optional(),
}).superRefine(({ period, from, to }, context) => {
  if (period && (from || to)) context.addIssue({ code: "custom", path: ["period"], message: "El periodo no admite fechas personalizadas." });
  if (from && to && from > to) context.addIssue({ code: "custom", path: ["to"], message: "La fecha final precede a la fecha inicial." });
});

export function validateOperationRecordsQuery(req) {
  return validatePaginationQuery(req, listQuerySchema);
}
