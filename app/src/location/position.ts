/**
 * Shared positions travel as ordinary text messages (direct or group), whose body
 * is a geo URI (RFC 5870) behind an invisible marker:
 *
 *   "\u001f" + "geo:45.92310,6.86970;u=12"
 *
 * 5 decimals ≈ 1 m. Reuses the whole delivery chain (outbox, group broadcast and
 * DM copies, notifications, storage) at about 27 bytes per position.
 */

export const POSITION_MARKER = '\u001f';

export interface SharedPosition {
  latitude: number;
  longitude: number;
  /** Uncertainty radius in metres, if known. */
  accuracy?: number;
}

const GEO =
  /^geo:(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:;u=(\d+(?:\.\d+)?))?$/;

export function encodePosition(p: SharedPosition): string {
  if (!validLatLon(p.latitude, p.longitude))
    throw new Error('invalid position');
  const u =
    p.accuracy !== undefined && Number.isFinite(p.accuracy) && p.accuracy >= 0
      ? `;u=${Math.round(p.accuracy)}`
      : '';
  return `${POSITION_MARKER}geo:${p.latitude.toFixed(5)},${p.longitude.toFixed(
    5,
  )}${u}`;
}

/** Returns the position if the message body is a shared position, else null. */
export function parsePosition(body: string): SharedPosition | null {
  if (!body.startsWith(POSITION_MARKER)) return null;
  const m = GEO.exec(body.slice(1));
  if (!m) return null;
  const latitude = Number(m[1]);
  const longitude = Number(m[2]);
  if (!validLatLon(latitude, longitude)) return null;
  return m[3] === undefined
    ? { latitude, longitude }
    : { latitude, longitude, accuracy: Number(m[3]) };
}

/** Text shown in notifications and previews instead of the raw geo URI. */
export function displayBody(body: string): string {
  return parsePosition(body) ? '📍 Position partagée' : body;
}

/** Human-readable coordinates, e.g. "45.92310° N, 6.86970° E". */
export function formatPosition(p: SharedPosition): string {
  const lat = `${Math.abs(p.latitude).toFixed(5)}° ${
    p.latitude >= 0 ? 'N' : 'S'
  }`;
  const lon = `${Math.abs(p.longitude).toFixed(5)}° ${
    p.longitude >= 0 ? 'E' : 'O'
  }`;
  return `${lat}, ${lon}`;
}

/** Great-circle distance in metres. */
export function distanceMeters(a: SharedPosition, b: SharedPosition): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function distanceLabel(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`;
}

function validLatLon(lat: number, lon: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}
