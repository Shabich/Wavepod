/**
 * Downloadable map regions: one file per French department (the lightest
 * useful cut), listed in the app. Files are OpenStreetMap extracts (Protomaps
 * basemap, ODbL) built by tools/maps/build-regions.sh and hosted as assets of
 * a GitHub release of this repository.
 *
 * Department outlines: Admin Express (IGN), Licence ouverte Etalab, via
 * github.com/gregoiredavid/france-geojson (only their bounding boxes are kept).
 */
import departements from './departements.json';
import sizes from './sizes.json';
import type { MetaRepository } from '../storage/meta';

/** Release that holds the region and font files. Bump with a new extract. */
export const MAPS_RELEASE =
  'https://github.com/Shabich/Wavepod/releases/download/maps-v1';
/** Each extra zoom level roughly doubles a file; 13 keeps paths visible (À valider). */
export const MAPS_MAXZOOM = 13;
export const FONTSTACKS = [
  'Noto Sans Regular',
  'Noto Sans Medium',
  'Noto Sans Italic',
];
/** Latin, Latin extended, combining accents, Greek, Cyrillic, punctuation. */
export const FONT_RANGES = [
  '0-255',
  '256-511',
  '512-767',
  '768-1023',
  '1024-1279',
  '8192-8447',
];

export interface RegionEntry {
  id: string;
  /** Department code, e.g. "74". */
  code: string;
  name: string;
  bbox: [number, number, number, number];
  url: string;
  /** Measured file size; unknown until the extracts are built. */
  bytes?: number;
  maxzoom: number;
}

export interface InstalledRegion extends RegionEntry {
  path: string;
  installedAt: number;
}

/** Platform side: file system and HTTP downloads (blob-util in the app, fakes in tests). */
export interface MapFiles {
  rootDir(): string;
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  remove(path: string): Promise<void>;
  move(from: string, to: string): Promise<void>;
  /** Downloads to `path`; progress in [0, 1]. Rejects on HTTP or disk error. */
  download(
    url: string,
    path: string,
    onProgress: (p: number) => void,
  ): Promise<void>;
}

/** Release asset name of a glyph file (assets are flat, no spaces). */
export function fontAssetName(stack: string, range: string) {
  return `font-${stack.replace(/ /g, '-')}-${range}.pbf`;
}

export function regionAssetName(id: string) {
  return `${id}.pmtiles`;
}

/** The built-in list of regions, sorted by department code. */
export const REGIONS: RegionEntry[] = (
  departements as { id: string; code: string; name: string; bbox: number[] }[]
).map(d => ({
  id: d.id,
  code: d.code,
  name: d.name,
  bbox: d.bbox as RegionEntry['bbox'],
  url: `${MAPS_RELEASE}/${regionAssetName(d.id)}`,
  bytes: (sizes as Record<string, number>)[d.id],
  maxzoom: MAPS_MAXZOOM,
}));

/** Accent- and case-insensitive search on name or code. */
export function searchRegions(query: string, list = REGIONS): RegionEntry[] {
  const q = fold(query.trim());
  if (!q) return list;
  return list.filter(
    r => fold(r.name).includes(q) || r.code.toLowerCase() === q,
  );
}

function fold(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const INSTALLED = 'maps_installed';

export class RegionStore {
  constructor(
    private readonly files: MapFiles,
    private readonly meta: MetaRepository,
  ) {}

  get fontsDir() {
    return `${this.files.rootDir()}/fonts`;
  }

  async installed(): Promise<InstalledRegion[]> {
    const raw = await this.meta.get(INSTALLED);
    const list = raw ? (JSON.parse(raw) as InstalledRegion[]) : [];
    const present: InstalledRegion[] = [];
    for (const r of list) if (await this.files.exists(r.path)) present.push(r);
    return present;
  }

  /** Downloads the glyphs (once) and the region file, then records it. */
  async install(
    region: RegionEntry,
    onProgress: (p: number) => void = () => undefined,
  ): Promise<InstalledRegion> {
    const root = this.files.rootDir();
    await this.files.mkdir(root);
    await this.ensureFonts();
    const path = `${root}/${region.id}.pmtiles`;
    const tmp = `${path}.part`;
    await this.files.remove(tmp).catch(() => undefined);
    await this.files.download(region.url, tmp, onProgress);
    await this.files.remove(path).catch(() => undefined);
    // Final name only once complete: a broken download never looks installed.
    await this.files.move(tmp, path);
    const installed: InstalledRegion = {
      ...region,
      path,
      installedAt: Date.now(),
    };
    const others = (await this.installed()).filter(r => r.id !== region.id);
    await this.meta.set(INSTALLED, JSON.stringify([...others, installed]));
    return installed;
  }

  async remove(id: string) {
    const list = await this.installed();
    const target = list.find(r => r.id === id);
    if (target) await this.files.remove(target.path);
    await this.meta.set(
      INSTALLED,
      JSON.stringify(list.filter(r => r.id !== id)),
    );
  }

  /** Installed region containing the point, the most detailed first. */
  async regionFor(lat: number, lon: number): Promise<InstalledRegion | null> {
    const hits = (await this.installed()).filter(r =>
      contains(r.bbox, lat, lon),
    );
    hits.sort((a, b) => area(a.bbox) - area(b.bbox));
    return hits[0] ?? null;
  }

  /** Downloads missing glyph files (new ranges reach older installs this way). */
  async ensureFonts() {
    for (const stack of FONTSTACKS) {
      const dir = `${this.fontsDir}/${stack}`;
      await this.files.mkdir(dir);
      for (const range of FONT_RANGES) {
        const path = `${dir}/${range}.pbf`;
        if (await this.files.exists(path)) continue;
        await this.files.download(
          `${MAPS_RELEASE}/${fontAssetName(stack, range)}`,
          path,
          () => undefined,
        );
      }
    }
  }
}

export function contains(
  b: [number, number, number, number],
  lat: number,
  lon: number,
) {
  return lon >= b[0] && lat >= b[1] && lon <= b[2] && lat <= b[3];
}

function area(b: [number, number, number, number]) {
  return (b[2] - b[0]) * (b[3] - b[1]);
}
