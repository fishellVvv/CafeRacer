import { describe, expect, it } from "vitest";
import { validatePointDraft } from "./pointsValidation.js";

const point = (sortOrder, role) => ({ sortOrder, role, name: null, latitude: 40, longitude: -3, establishmentId: null });

describe("validación local del recorrido", () => {
  it("admite borradores incompletos y posiciones no consecutivas", () => {
    expect(validatePointDraft([], false)).toEqual([]);
    expect(validatePointDraft([point(-10, "departure"), point(50, "arrival")], true)).toEqual([]);
  });
  it("detecta posiciones y extremos inválidos sin prohibir coordenadas repetidas", () => {
    expect(validatePointDraft([point(2, "departure"), point(2, "arrival")], false)).not.toEqual([]);
    expect(validatePointDraft([point(2, "arrival"), point(4, "departure")], true)).not.toEqual([]);
  });
  it("rechaza coordenadas imprecisas e identificadores BIGINT inválidos", () => {
    expect(validatePointDraft([{ ...point(1, "intermediate"), latitude: 40.1234567, establishmentId: "9223372036854775808" }], false)).toHaveLength(2);
  });
});
