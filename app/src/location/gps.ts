/**
 * One-shot phone position, read only when the user taps "Partager ma position".
 * Uses MapLibre's location module (no extra dependency). The GPS works without
 * network; the first fix can take tens of seconds outdoors (À valider sur terrain).
 */
import {
  LocationManager,
  type GeolocationPosition,
} from '@maplibre/maplibre-react-native';
import type { SharedPosition } from './position';

export class LocationError extends Error {}

const FIX_TIMEOUT_MS = 30_000;

export async function currentPosition(): Promise<SharedPosition> {
  if (!(await LocationManager.requestPermissions())) {
    throw new LocationError('Localisation refusée');
  }
  const now = await LocationManager.getCurrentPosition();
  const pos =
    now ??
    (await new Promise<GeolocationPosition>((resolve, reject) => {
      const timer = setTimeout(() => {
        LocationManager.removeListener(on);
        reject(new LocationError('Pas de position GPS pour l’instant'));
      }, FIX_TIMEOUT_MS);
      function on(p: GeolocationPosition) {
        clearTimeout(timer);
        LocationManager.removeListener(on);
        resolve(p);
      }
      LocationManager.addListener(on);
    }));
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
  };
}
