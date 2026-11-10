import { describe, expect, it } from "vitest";
import { haversineKilometres, nearestEstablishment } from "./proximity.js";

describe("R05F06T02 / Haversine geographic approximation", () => {
  it("calculates coincident points and a known one-degree equatorial arc in kilometres", () => {
    expect(haversineKilometres({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 })).toBe(0);
    expect(haversineKilometres({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(111.195, 3);
  });
  it("handles the antimeridian and antipodes without NaN or a long-way-round distance", () => {
    expect(haversineKilometres({ latitude: 0, longitude: 179.9 }, { latitude: 0, longitude: -179.9 })).toBeCloseTo(22.239, 3);
    expect(haversineKilometres({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 180 })).toBeCloseTo(20015.1, 1);
  });
  it("selects the nearest supplied active-catalogue entry without sorting, rounding before comparison or changing data", () => {
    const far = Object.freeze({ id: "1", latitude: 0, longitude: 10 });
    const near = Object.freeze({ id: "9223372036854775807", latitude: 0, longitude: 0.9999 });
    const other = Object.freeze({ id: "2", latitude: 0, longitude: 1 });
    const items = Object.freeze([far, other, near]), position = Object.freeze({ latitude: 0, longitude: 0 });
    expect(nearestEstablishment(position, items).establishment).toBe(near);
    expect(items.map(row => row.id)).toEqual([far.id, other.id, near.id]);
    expect(nearestEstablishment(position, [far, other]).establishment).toBe(other);
  });
  it("retains the public order for equal distances and returns no result for an empty catalogue", () => {
    const first = { id: "10", latitude: 0, longitude: 1 }, second = { id: "2", latitude: 0, longitude: -1 };
    expect(nearestEstablishment({ latitude: 0, longitude: 0 }, [first, second]).establishment).toBe(first);
    expect(nearestEstablishment({ latitude: 0, longitude: 0 }, [])).toBeNull();
  });
  it.each([{ latitude: NaN, longitude: 0 }, { latitude: 91, longitude: 0 }, { latitude: 0, longitude: Infinity }, { latitude: "0", longitude: 0 }])(
    "rejects unusable coordinates instead of coercing or inventing a distance", position => {
      expect(() => haversineKilometres(position, { latitude: 0, longitude: 0 })).toThrow(RangeError);
    });
});
