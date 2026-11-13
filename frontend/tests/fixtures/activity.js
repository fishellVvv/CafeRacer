export function makeActivityDetail(type = "event", overrides = {}) {
  const common = { type, id: "21", title: type === "event" ? "Encuentro" : "Salida", establishmentId: "7", establishmentName: "Cafe",
    startsAt: "2035-06-02T10:00:00.000Z", expectedEndAt: "2035-06-02T12:00:00.000Z", cancelled: false,
    description: "Descripción", capacity: 5, creditCost: 2, availablePlaces: 4,
    registrationStartsAt: "2035-06-01T08:00:00.000Z", registrationEndsAt: "2035-06-02T09:00:00.000Z" };
  return { ...common, ...(type === "event" ? { accessMode: "registered_users" } : {
    meetingPoint: "Plaza", participationConditions: "Casco", route: { id: "31", name: "Ruta privada", shortDescription: null, fullDescription: null,
      geographicArea: null, approximateDistanceKm: null, estimatedDurationMinutes: null, difficulty: "easy", routeType: "linear",
      offroadPercentage: null, hasGpx: false, points: [] },
  }), ...overrides };
}
export function activitySummary(activity) {
  return Object.fromEntries(["type", "id", "title", "establishmentId", "establishmentName", "startsAt", "expectedEndAt", "cancelled"].map(key => [key, activity[key]]));
}
