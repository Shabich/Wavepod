/**
 * One-shot phone position, read only when the user taps "Partager ma position".
 * Uses MapLibre's location module (no extra dependency). The GPS works without
 * network; the first fix can take tens of seconds outdoors (À valider sur terrain).
 */
import type { SharedPosition } from './position';

export class LocationError extends Error {}

const FIX_TIMEOUT_MS = 30_000;

export async function currentPosition(): Promise<SharedPosition> {
  const { LocationManager } =
    require('@maplibre/maplibre-react-native') as typeof import('@maplibre/maplibre-react-native');
  if (!(await LocationManager.requestPermissions())) {
    throw new LocationError('Localisation refusée');
  }
  const now = await LocationManager.getCurrentPosition();
  const pos =
    now ??
    (await new Promise<
      import('@maplibre/maplibre-react-native').GeolocationPosition
    >((resolve, reject) => {
      const timer = setTimeout(() => {
        LocationManager.removeListener(on);
        reject(new LocationError('Pas de position GPS pour l’instant'));
      }, FIX_TIMEOUT_MS);
      function on(
        p: import('@maplibre/maplibre-react-native').GeolocationPosition,
      ) {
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
