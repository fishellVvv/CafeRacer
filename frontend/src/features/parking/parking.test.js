import { describe, expect, it, vi } from "vitest";
import { madridInstants, localParkingTime, parkingInputTime } from "./dates.js";
import { loginPath, loginReturnPath } from "../auth/auth.js";
import { availabilityOptions, blockOptions, saveBlock, preselectedEstablishment } from "./parking.js";

const block = { id: "9007199254740993", establishmentId: "7", startsAt: "2030-06-01T08:00:00.000001Z", endsAt: "2030-06-01T09:00:00.000Z",
  capacity: 4, creditCost: 0, availablePlaces: 4, cancelled: false, acceptingReservations: true };
const signal = new AbortController().signal;

describe("IF-18/IF-23 dates, safe navigation and API-B08 transport", () => {
  it("converts Madrid summer/winter dates without relying on the browser timezone, preserving microseconds", () => {
    expect(madridInstants("2030-06-01T10:00")).toEqual(["2030-06-01T08:00:00Z"]);
    expect(madridInstants("2030-01-01T10:00:01.000001")).toEqual(["2030-01-01T09:00:01.000001Z"]);
    expect(localParkingTime(block.startsAt)).toBe("2030-06-01T10:00:00.000001");
    expect(parkingInputTime(block.startsAt)).toBe("2030-06-01T10:00:00.000");
    expect(madridInstants("2026-03-29T02:30")).toEqual([]);
    expect(madridInstants("2026-10-25T02:30")).toEqual(["2026-10-25T00:30:00Z", "2026-10-25T01:30:00Z"]);
    for (const value of ["", "0000-01-01T10:00", "2026-02-30T10:00", "2026-01-01T25:00"]) expect(madridInstants(value)).toEqual([]);
  });
  it("retains only exact parking destinations and validates manager context after login", () => {
    const user = { administrativeRole: null, managedEstablishmentId: null };
    for (const path of ["/aparcamiento", "/aparcamiento?establecimiento=9007199254740993"]) {
      expect(loginReturnPath(loginPath(path).split("?")[1], user)).toBe(path);
    }
    const path = "/gestion/establecimientos/7/aparcamiento", search = "?" + new URLSearchParams({ returnTo: path });
    expect(loginReturnPath(search, user)).toBe("/cuenta");
    expect(loginReturnPath(search, { administrativeRole: "general_administrator" })).toBe(path);
    expect(loginReturnPath(search, { administrativeRole: "establishment_manager", managedEstablishmentId: "7" })).toBe(path);
    for (const value of ["//other.test/aparcamiento", "/aparcamiento?establecimiento=01", "/aparcamiento?establecimiento=7&establecimiento=8",
      "/aparcamiento?establecimiento=%37", "/aparcamiento?establecimiento=7#x", "/gestion/establecimientos/7/../aparcamiento"]) {
      expect(loginReturnPath("?" + new URLSearchParams({ returnTo: value }), { administrativeRole: "general_administrator" })).toBe("/cuenta");
    }
    expect(preselectedEstablishment("?establecimiento=7&establecimiento=8")).toBe("");
  });
  it("uses private identity-scoped queries, cookies and no-store with the exact date contract", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ items: [block] })); vi.stubGlobal("fetch", fetch);
    const options = availabilityOptions("5", "7", "2030-06-01");
    expect(options).toMatchObject({ meta: { private: true }, gcTime: 0, retry: false });
    expect(options.queryKey).not.toEqual(availabilityOptions("6", "7", "2030-06-01").queryKey);
    expect(await options.queryFn({ signal })).toEqual({ items: [block] });
    expect(fetch).toHaveBeenCalledWith("/api/v1/establishments/7/parking-availability?date=2030-06-01",
      expect.objectContaining({ signal, credentials: "same-origin", cache: "no-store" }));
  });
  it("sends a partial PATCH with CSRF and never retries uncertain writes", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ ...block, capacity: 5, availablePlaces: 5 })); vi.stubGlobal("fetch", fetch);
    await saveBlock("7", block.id, { capacity: 5 }, { signal, csrfToken: "x".repeat(43) });
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(`/api/v1/establishments/7/parking-blocks/${block.id}`, expect.objectContaining({ method: "PATCH",
      body: '{"capacity":5}', headers: expect.objectContaining({ "X-CSRF-Token": "x".repeat(43) }) }));
    fetch.mockRejectedValueOnce(new TypeError("Network failure"));
    await expect(saveBlock("7", null, {}, { signal, csrfToken: "x".repeat(43) })).rejects.toMatchObject({ uncertain: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("rejects malformed or cross-context detail responses and does not expose raw field errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ ...block, establishmentId: "8" }))
      .mockResolvedValueOnce(Response.json({ status: 422, errors: [{ source: "body", field: "/capacity", detail: "private SQL" }] },
        { status: 422, headers: { "content-type": "application/problem+json" } })));
    await expect(blockOptions("5", "7", block.id).queryFn({ signal })).rejects.toMatchObject({ uncertain: false });
    await expect(saveBlock("7", block.id, { capacity: 0 }, { signal, csrfToken: "x".repeat(43) })).rejects.toMatchObject({
      fieldErrors: { capacity: "La capacidad debe ser un número entero mayor que cero." } });
  });
});
