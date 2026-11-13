export function makeRouteDetail(overrides = {}) {
  return { id: "9007199254740993", name: "Ruta de prueba", difficulty: "easy", routeType: "linear", shortDescription: null,
    geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, offroadPercentage: null, hasGpx: false, fullDescription: null,
    points: [{ id: "11", sortOrder: 1, role: "departure", name: "Inicio", latitude: 40, longitude: -3, establishmentId: null },
      { id: "12", sortOrder: 2, role: "arrival", name: "Fin", latitude: 41, longitude: -4, establishmentId: null }], ...overrides };
}
export const makeManagedRoute = (overrides = {}) => ({ ...makeRouteDetail(), publicationStatus: "unpublished", originEstablishmentId: "7", responsibleEstablishmentId: "7", ...overrides });
