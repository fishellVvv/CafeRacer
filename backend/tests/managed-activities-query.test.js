import { describe, expect, it } from "vitest";
import { validateManagedActivitiesQuery } from "../src/modules/activities/activities.validation.js";

describe("managed activity list parameters", () => {
  it("accepts combined filters and bounded pagination", () => {
    expect(validateManagedActivitiesQuery({ originalUrl: "/?page=2&pageSize=20&name=Ruta&status=cancelled&period=past" }))
      .toEqual({ page: 2, pageSize: 20, name: "Ruta", status: "cancelled", period: "past" });
    expect(validateManagedActivitiesQuery({ originalUrl: "/" })).toEqual({ page: 1, pageSize: 20 });
  });
  it.each(["page=0", "pageSize=101", "name=", "name=a&name=b", "status=invalid", "period=invalid", "other=x"])("rejects invalid query %s", query => {
    expect(() => validateManagedActivitiesQuery({ originalUrl: `/?${query}` })).toThrow();
  });
});
