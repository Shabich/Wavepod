/**
 * Downloadable map regions. A catalog (JSON, hosted with the files) lists regions
 * and the glyph files; the user downloads the regions they need before leaving.
 *
 * catalog.json:
 * {
 *   "version": 1,
 *   "fonts": { "baseUrl": "https://…/fonts", "fontstacks": ["Noto Sans Regular", …],
 *              "ranges": ["0-255", "256-511", "8192-8447"] },
 *   "regions": [{ "id": "alpes-nord", "name": "Alpes du Nord", "bbox": [w, s, e, n],
 *                 "url": "https://…/alpes-nord.pmtiles", "bytes": 312000000,
 *                 "maxzoom": 14, "updated": "2026-11-20" }]
 * }
 */
import type { MetaRepository } from '../storage/meta';

export interface RegionEntry {
  id: string;
  name: string;
  bbox: [number, number, number, number];
  url: string;
  bytes: number;
  maxzoom: number;
  updated?: string;
}

export interface Catalog {
  version: 1;
  fonts: { baseUrl: string; fontstacks: string[]; ranges: string[] };
  regions: RegionEntry[];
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
  fetchJson(url: string): Promise<unknown>;
  /** Downloads to `path`; progress in [0, 1]. Rejects on HTTP or disk error. */
  download(
    url: string,
    path: string,
    onProgress: (p: number) => void,
  ): Promise<void>;
}

export class CatalogError extends Error {}

const INSTALLED = 'maps_installed';
const CATALOG_URL = 'maps_catalog_url';

/**
 * No hosting chosen yet (tasks/11-position-carte.md): the catalog URL is set in
 * Réglages until a default is decided.
 */
export const DEFAULT_CATALOG_URL = '';

export function parseCatalog(raw: unknown): Catalog {
  const c = raw as Catalog;
  const ok =
    c &&
    c.version === 1 &&
    c.fonts &&
    typeof c.fonts.baseUrl === 'string' &&
    Array.isArray(c.fonts.fontstacks) &&
    Array.isArray(c.fonts.ranges) &&
    Array.isArray(c.regions) &&
    c.regions.every(
      r =>
        /^[a-z0-9-]{1,40}$/.test(r.id) &&
        typeof r.name === 'string' &&
        typeof r.url === 'string' &&
        Array.isArray(r.bbox) &&
        r.bbox.length === 4 &&
        r.bbox.every(n => typeof n === 'number') &&
        typeof r.bytes === 'number' &&
        typeof r.maxzoom === 'number',
    );
  if (!ok) throw new CatalogError('invalid catalog');
  return c;
}

export class RegionStore {
  constructor(
    private readonly files: MapFiles,
    private readonly meta: MetaRepository,
  ) {}

  get fontsDir() {
    return `${this.files.rootDir()}/fonts`;
  }

  async catalogUrl(): Promise<string> {
    return (await this.meta.get(CATALOG_URL)) ?? DEFAULT_CATALOG_URL;
  }

  async setCatalogUrl(url: string) {
    await this.meta.set(CATALOG_URL, url.trim());
  }

  async fetchCatalog(): Promise<Catalog> {
    const url = await this.catalogUrl();
    if (!url) throw new CatalogError('no catalog configured');
    return parseCatalog(await this.files.fetchJson(url));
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
    catalog: Catalog,
    region: RegionEntry,
    onProgress: (p: number) => void = () => undefined,
  ): Promise<InstalledRegion> {
    const root = this.files.rootDir();
    await this.files.mkdir(root);
    await this.installFonts(catalog);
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
    const hits = (await this.installed()).filter(
      r =>
        lon >= r.bbox[0] &&
        lat >= r.bbox[1] &&
        lon <= r.bbox[2] &&
        lat <= r.bbox[3],
    );
    hits.sort((a, b) => area(a.bbox) - area(b.bbox));
    return hits[0] ?? null;
  }

  private async installFonts(catalog: Catalog) {
    for (const stack of catalog.fonts.fontstacks) {
      const dir = `${this.fontsDir}/${stack}`;
      await this.files.mkdir(dir);
      for (const range of catalog.fonts.ranges) {
        const path = `${dir}/${range}.pbf`;
        if (await this.files.exists(path)) continue;
        await this.files.download(
          `${catalog.fonts.baseUrl}/${encodeURIComponent(stack)}/${range}.pbf`,
          path,
          () => undefined,
        );
      }
    }
  }
}

function area(b: [number, number, number, number]) {
  return (b[2] - b[0]) * (b[3] - b[1]);
}
