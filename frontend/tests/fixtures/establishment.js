// Controlled test data only; never imported by application components.
export function makeEstablishmentDetail(overrides = {}) {
  return {
    id: "9223372036854775807", tradeName: "Local ficticio A", address: "Dirección de prueba A",
    latitude: 40.416775, longitude: -3.70379, description: "Descripción pública del local.",
    openingHours: "Horario descriptivo de prueba", contactPhone: "+34910000000",
    contactEmail: "local@example.com", operationalNotices: "Acceso por entrada principal.",
    services: [
      { id: "9223372036854775807", type: { id: "9007199254740993", name: "Cafetería" },
        name: "Barra de prueba", description: "Servicio de prueba", available: true },
      { id: "2", type: { id: "9007199254740993", name: "Cafetería" },
        name: null, description: null, available: false },
    ], ...overrides,
  };
}
