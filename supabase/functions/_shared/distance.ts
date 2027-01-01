type Point = { lat?: number | string | null; lng?: number | string | null };

function toPoint(point: Point | null | undefined) {
  if (point?.lat == null || point?.lng == null) return null;
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

// Straight-line distance in km, or null when either place has no location.
export function distanceKm(from: Point | null | undefined, to: Point | null | undefined) {
  const start = toPoint(from);
  const end = toPoint(to);
  if (!start || !end) return null;

  const rad = Math.PI / 180;
  const a = Math.sin((end.lat - start.lat) * rad / 2) ** 2
    + Math.cos(start.lat * rad) * Math.cos(end.lat * rad) * Math.sin((end.lng - start.lng) * rad / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}
