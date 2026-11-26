/**
 * Offline map style: Protomaps basemap layers (BSD-3) over a local PMTiles file,
 * local glyphs, no sprite (icon images stripped, their labels kept).
 * Data © OpenStreetMap contributors (ODbL): attribution must stay visible.
 */
import { layers, namedFlavor } from '@protomaps/basemaps';
import type { StyleSpecification } from '@maplibre/maplibre-react-native';

export const OSM_ATTRIBUTION = '© OpenStreetMap';
export const SOURCE_ID = 'protomaps';

export interface StyleInput {
  /** Absolute path of the region's .pmtiles file. */
  pmtilesPath: string;
  /** Directory holding "<fontstack>/<range>.pbf". */
  fontsDir: string;
  scheme: 'light' | 'dark';
}

export function fileUrl(path: string) {
  return `file://${encodeURI(path)}`;
}

export function buildStyle({
  pmtilesPath,
  fontsDir,
  scheme,
}: StyleInput): StyleSpecification {
  const base = layers(SOURCE_ID, namedFlavor(scheme), {
    lang: 'fr',
  }) as unknown as Record<string, unknown>[];
  const cleaned = base.map(layer => {
    const layout = layer.layout as Record<string, unknown> | undefined;
    if (!layout || !('icon-image' in layout)) return layer;
    const rest = { ...layout };
    delete rest['icon-image'];
    return { ...layer, layout: rest };
  });
  return {
    version: 8,
    glyphs: `${fileUrl(fontsDir)}/{fontstack}/{range}.pbf`,
    sources: {
      [SOURCE_ID]: {
        type: 'vector',
        url: `pmtiles://${fileUrl(pmtilesPath)}`,
        attribution: OSM_ATTRIBUTION,
      },
    },
    layers: cleaned as unknown as StyleSpecification['layers'],
  };
}
