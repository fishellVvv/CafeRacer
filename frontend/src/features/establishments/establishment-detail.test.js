import { describe, expect, it, vi } from "vitest";
import { makeEstablishmentDetail } from "../../../tests/fixtures/establishment.js";
import { getEstablishment } from "./establishments.js";

const detail = makeEstablishmentDetail();
const request = () => getEstablishment(detail.id, {});

describe("establishment detail HTTP access", () => {
  it("requests one direct detail, keeping all identifiers and the exact AbortSignal", async () => {
    const signal = new AbortController().signal;
    const mock = vi.fn().mockResolvedValue(Response.json(detail)); vi.stubGlobal("fetch", mock);
    await expect(getEstablishment(detail.id, { signal })).resolves.toEqual(detail);
    expect(mock).toHaveBeenCalledExactlyOnceWith(`/api/v1/establishments/${detail.id}`, {
      headers: { Accept: "application/json" }, signal,
    });
  });

  it("selects exactly eleven fields and the service contract, omitting internal extras", async () => {
    const extra = structuredClone(detail);
    extra.internal = "private"; extra.services[0].internal = "private"; extra.services[0].type.internal = "private";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(extra)));
    expect(await request()).toEqual(detail);
  });

  it("accepts explicit optional nulls and an empty service array", async () => {
    const value = makeEstablishmentDetail({ description: null, openingHours: null, contactPhone: null,
      contactEmail: null, operationalNotices: null, services: [] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
    await expect(request()).resolves.toEqual(value);
  });

  it("preserves service order and allows repeated types and names with different ids", async () => {
    const value = makeEstablishmentDetail({ services: [
      { ...detail.services[0], id: "9" }, { ...detail.services[0], id: "3", available: false },
    ] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
    await expect(request()).resolves.toEqual(value);
  });

  it.each([null, [], { items: [detail] }, { ...detail, id: "1" }, { ...detail, id: 1 },
    { ...detail, latitude: "40" }, { ...detail, longitude: 181 }, { ...detail, tradeName: " " },
    { ...detail, description: undefined }, { ...detail, openingHours: 1 },
    { ...detail, contactPhone: undefined }, { ...detail, contactEmail: undefined },
    { ...detail, operationalNotices: undefined }, { ...detail, services: null },
    { ...detail, services: [{}] }, { ...detail, services: [detail.services[0], detail.services[0]] },
    { ...detail, services: [{ ...detail.services[0], available: "false" }] },
    { ...detail, services: [{ ...detail.services[0], name: undefined }] },
    { ...detail, services: [{ ...detail.services[0], description: undefined }] },
    { ...detail, services: [{ ...detail.services[0], type: { id: 1, name: "Tipo" } }] },
    { ...detail, services: [{ ...detail.services[0], type: { id: "1", name: "" } }] },
  ])("rejects a malformed or mismatched detail: %j", async value => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
    await expect(request()).rejects.toThrow("Respuesta de la API no válida.");
  });

  it.each([400, 404, 500, 503])("retains HTTP %i without retaining sensitive Problem Details", async status => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ type: "about:blank", status,
      title: "private-marker", detail: "SELECT private-marker" },
    { status, headers: { "Content-Type": "application/problem+json" } })));
    const error = await request().catch(error => error);
    expect(error.status).toBe(status); expect(error.name).toBe("ApiProblemError");
    expect(error.message).not.toContain("private-marker");
    expect(JSON.stringify(error)).not.toContain("private-marker");
  });

  it("retains a 404 even when its problem body is not valid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private-marker",
      { status: 404, headers: { "Content-Type": "application/problem+json" } })));
    await expect(request()).rejects.toMatchObject({ status: 404 });
  });

  it("encodes a path value as one segment and lets the API reject an invalid identifier", async () => {
    const mock = vi.fn().mockResolvedValue(new Response(null, { status: 400 })); vi.stubGlobal("fetch", mock);
    await expect(getEstablishment("1/2", {})).rejects.toMatchObject({ status: 400 });
    expect(mock).toHaveBeenCalledWith("/api/v1/establishments/1%2F2", expect.any(Object));
  });

  it("never silently accepts a Number as an identifier", async () => {
    const mock = vi.fn(); vi.stubGlobal("fetch", mock);
    await expect(getEstablishment(1, {})).rejects.toBeInstanceOf(TypeError);
    expect(mock).not.toHaveBeenCalled();
  });

  it.each([new TypeError("network"), new DOMException("Aborted", "AbortError")])(
    "propagates network and cancellation failures", async error => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error)); await expect(request()).rejects.toBe(error);
    },
  );

  it("rejects a successful non-JSON response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>")));
    await expect(request()).rejects.toThrow("Respuesta de la API no válida.");
  });
});
