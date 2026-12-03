import { describe, expect, it, vi } from "vitest";
import * as audit from "../src/modules/audit/audit.service.js";
import * as repository from "../src/modules/audit/audit.repository.js";
import { validateOperationRecordsQuery } from "../src/modules/audit/audit.validation.js";

describe("API-277 audit query validation", () => {
  const validate = query => validateOperationRecordsQuery({ originalUrl: `/api/v1/admin/operation-records?${query}` });

  it("preserves pagination defaults and accepts combined filters with either date bound", () => {
    expect(validate("")).toEqual({ page: 1, pageSize: 20 });
    expect(validate("responsible=%20Ana%25_%5C%20&operationType=update&resourceType=route&from=2028-02-29&page=2"))
      .toEqual({ page: 2, pageSize: 20, responsible: "Ana%_\\", operationType: "update", resourceType: "route", from: "2028-02-29" });
    expect(validate("to=2028-02-29")).toMatchObject({ to: "2028-02-29" });
    expect(validate("from=2028-02-29&to=2028-02-29")).toMatchObject({ from: "2028-02-29", to: "2028-02-29" });
  });

  it.each([
    "responsible=%20", "responsible=a%00", "responsible=a&responsible=b",
    "operationType=delete", "resourceType=system", "resourceType=constructor",
    "period=nextWeek", "period=today&from=2028-01-01", "period=last7&to=2028-01-01",
    "from=2027-02-29", "from=0000-01-01", "to=2028-12-32", "to=2028-1-01",
    "from=2028-01-02&to=2028-01-01", "to=2028-01-01&to=2028-01-02",
  ])("rejects invalid filters %s", query => {
    expect(() => validate(query)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

const privateFields = { password: "excluded-password", passwordHash: "excluded-hash", token: "excluded-token",
  cookie: "excluded-cookie", associationProof: "excluded-proof", storageLocator: "excluded-locator",
  credentials: { secret: "excluded-secret" }, contactEmail: "excluded@example.test" };
const image = { fileId: "31", isPrimary: true, sortOrder: 8 };

describe("R12F01 central audit field policy", () => {
  it.each([
    ["recordRouteUpdate", "insertRouteUpdate", "routeId", { name: "Ruta", gpxFileId: "32" }],
    ["recordEventChange", "insertEventOperation", "eventId", { title: "Evento", accessMode: "informational" }],
    ["recordRideUpdate", "insertRideUpdate", "rideId", { title: "Salida", routeId: "32" }],
    ["recordMerchandiseChange", "insertMerchandiseOperation", "productId", { name: "Producto", priceEur: "12.30" }],
    ["recordEstablishmentGalleryChange", "insertEstablishmentUpdate", "establishmentId", {}],
  ])("%s selects domain fields and image associations without private metadata", async (method, insert, resource, fields) => {
    const spy = vi.spyOn(repository, insert).mockResolvedValue();
    const before = { ...fields, images: [], ...privateFields };
    const after = { ...fields, images: [{ ...image, ...privateFields, owner: { email: "excluded@example.test" } }],
      ...privateFields, actorId: "999", origin: "system", operationType: "deactivate", resource: { id: "999" } };
    await audit[method]({}, "11", "22", before, after);
    expect(spy).toHaveBeenCalledExactlyOnceWith({}, { actorId: "11", [resource]: "22",
      previousValues: { ...fields, images: [] }, newValues: { ...fields, images: [image] } });
  });

  it("selects only route point fields and preserves their identity, nulls and order", async () => {
    const spy = vi.spyOn(repository, "insertRouteUpdate").mockResolvedValue();
    const point = { id: "41", sortOrder: 5, role: "departure", name: null, latitude: 40.123456, longitude: -3, establishmentId: "42" };
    await audit.recordRouteUpdate({}, "11", "22", { points: [] }, { points: [{ ...point, ...privateFields, establishment: { contactPhone: "excluded" } }] });
    expect(spy).toHaveBeenCalledWith({}, { actorId: "11", routeId: "22", previousValues: { points: [] }, newValues: { points: [point] } });
  });

  it.each(["recordEventChange", "recordMerchandiseChange"])("%s preserves SQL absence at creation and necessary free text", async method => {
    const insert = method === "recordEventChange" ? "insertEventOperation" : "insertMerchandiseOperation";
    const spy = vi.spyOn(repository, insert).mockResolvedValue();
    const values = { description: "Texto descriptivo sobre un diseño con la palabra token", ...privateFields };
    await audit[method]({}, "11", "22", null, values);
    expect(spy.mock.calls[0][1]).toMatchObject({ previousValues: null,
      newValues: { description: values.description } });
  });

  it.each([
    [], "not an object", { name: { password: "excluded" } }, { name: Number.NaN },
    { images: {} }, { images: [null] }, { images: [{ fileId: { token: "excluded" } }] },
  ].map(values => [values]))("rejects incompatible JSON audit shapes before insertion: %j", async values => {
    const spy = vi.spyOn(repository, "insertMerchandiseOperation").mockResolvedValue();
    await expect(audit.recordMerchandiseChange({}, "11", "22", {}, values)).rejects.toThrow(TypeError);
    expect(spy).not.toHaveBeenCalled();
  });

  it("keeps role attribution limited to changed administrative fields", async () => {
    const spy = vi.spyOn(repository, "insertUserOperation").mockResolvedValue();
    const before = { id: "22", administrativeRole: null, managedEstablishmentId: null, ...privateFields };
    const after = { ...before, administrativeRole: "establishment_manager", managedEstablishmentId: "33", email: "excluded@example.test" };
    await audit.recordAdministrationChange({}, "11", before, after);
    await audit.recordAdministrationChange({}, "11", after, after);
    expect(spy).toHaveBeenCalledExactlyOnceWith({}, { actorId: "11", userId: "22", operationType: "set_role",
      previousValues: { administrativeRole: null, managedEstablishmentId: null },
      newValues: { administrativeRole: "establishment_manager", managedEstablishmentId: "33" } });
  });

  it("references credit and membership histories without copying their contents", async () => {
    const credit = vi.spyOn(repository, "insertCreditOperation").mockResolvedValue();
    const membership = vi.spyOn(repository, "insertMembershipOperation").mockResolvedValue();
    const now = new Date("2030-01-01T00:00:00Z");
    await audit.recordCreditAdjustment({}, "11", { cmv_id: "44", cmv_occurred_at: now, amount: 100, ...privateFields }, true);
    await audit.recordPromotionalTransfer({}, "11", { cmv_id: "45", cmv_occurred_at: now, amount: 50, ...privateFields });
    await audit.recordMembershipConfirmation({}, "11", "55", "56", now);
    expect(credit.mock.calls.map(call => call[1])).toEqual([
      { actorId: "11", movementId: "44", operationType: "credit_increase", now },
      { actorId: "11", movementId: "45", operationType: "promotional_transfer", now },
    ]);
    expect(membership).toHaveBeenCalledExactlyOnceWith({}, { actorId: "11", membershipId: "55", periodId: "56", now });
  });
});
