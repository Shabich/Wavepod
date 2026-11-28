/** Minimal stack navigation: the app has a handful of screens. */
export type Route =
  | { name: 'home' }
  | { name: 'module' }
  | { name: 'myQr' }
  | { name: 'addContact'; link?: string }
  | { name: 'chat'; contactId: string }
  | { name: 'diagnostics' }
  | { name: 'settings' }
  | { name: 'profile' }
  | { name: 'newGroup' }
  | { name: 'group'; groupId: string }
  | { name: 'map'; focus?: MapFocus }
  | { name: 'mapRegions' };

/** A shared position to center the map on. */
export interface MapFocus {
  latitude: number;
  longitude: number;
  accuracy?: number;
  label: string;
}

export type Navigate = (route: Route) => void;
