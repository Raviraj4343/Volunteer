/**
 * utils/geo.js — small helpers for GeoJSON + distances.
 *
 * Connects to: services/mission.service.js (nearby search),
 * models/Mission.js (location.point is a GeoJSON Point).
 *
 * GeoJSON order is [longitude, latitude] — the OPPOSITE of how humans
 * (and the frontend: { lat, lng }) write it.
 */

export function toPoint({ lat, lng }) {
  return { type: "Point", coordinates: [lng, lat] };
}

export function fromPoint(point) {
  if (!point?.coordinates || point.coordinates.length < 2) return null;
  return { lat: point.coordinates[1], lng: point.coordinates[0] };
}

export function kmToMeters(km) {
  return Number(km) * 1000;
}

export function metersToKm(meters) {
  return Math.round((Number(meters) / 1000) * 10) / 10;
}

export function parseOrigin(query) {
  if (query?.lat === undefined || query?.lng === undefined || query.lat === "" || query.lng === "") {
    return null;
  }

  const lat = Number(query.lat);
  const lng = Number(query.lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return { lat, lng };
}

/** Straight-line ("as the crow flies") distance between two { lat, lng } in km, rounded to 0.1. */
export function distanceKmBetween(a, b) {
  if (!a || !b) return null;
  return Math.round(distanceMetersBetween(a, b) / 100) / 10;
}

/** Same as above, in exact meters (for "are you at the mission?" checks). */
export function distanceMetersBetween(a, b) {
  const R = 6371000; // Earth's radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  // Haversine formula
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
