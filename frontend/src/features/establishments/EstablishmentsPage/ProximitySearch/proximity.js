const earthRadiusKm = 6371;
const radians = degrees => degrees * Math.PI / 180;

function validCoordinates(point) {
  return point && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

export function haversineKilometres(from, to) {
  if (!validCoordinates(from) || !validCoordinates(to)) throw new RangeError("Coordinates must be finite and within geographic bounds.");
  const latitudeDifference = radians(to.latitude - from.latitude), longitudeDifference = radians(to.longitude - from.longitude);
  const a = Math.sin(latitudeDifference / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(longitudeDifference / 2) ** 2;
  // Round-off near antipodes must not put the square roots outside their domain.
  const bounded = Math.max(0, Math.min(1, a));
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded));
}

// The existing public API supplies only active establishments. Keep its order,
// including when distances tie; neither the catalogue nor the position is mutated.
export function nearestEstablishment(position, establishments) {
  let nearest = null;
  for (const establishment of establishments) {
    const distanceKm = haversineKilometres(position, establishment);
    if (!nearest || distanceKm < nearest.distanceKm) nearest = { establishment, distanceKm };
  }
  return nearest;
}
