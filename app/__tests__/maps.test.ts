import { buildStyle, OSM_ATTRIBUTION } from '../src/maps/style';
import {
  MAPS_RELEASE,
  REGIONS,
  RegionStore,
  fontAssetName,
  searchRegions,
  type MapFiles,
} from '../src/maps/regions';
import { MetaRepository } from '../src/storage/meta';
import { migrate } from '../src/storage/migrations';
import { NodeSqliteDatabase } from './nodeSqlite';

describe('offline style', () => {
  const input = {
    pmtilesPath: '/data/maps/alpes nord.pmtiles',
    fontsDir: '/data/maps/fonts',
  };

  it('reads a local PMTiles file with local glyphs and OSM attribution', () => {
    const style = buildStyle({ ...input, scheme: 'light' });
    const src = style.sources.protomaps as { url: string; attribution: string };
    expect(src.url).toBe('pmtiles://file:///data/maps/alpes%20nord.pmtiles');
    expect(src.attribution).toBe(OSM_ATTRIBUTION);
    expect(style.glyphs).toBe(
      'file:///data/maps/fonts/{fontstack}/{range}.pbf',
    );
  });

  it('needs no sprite: icon images are stripped, labels kept', () => {
    const style = buildStyle({ ...input, scheme: 'light' });
    expect(style.sprite).toBeUndefined();
    const json = JSON.stringify(style.layers);
    expect(json).not.toContain('icon-image');
    expect(json).toContain('text-field');
    expect(style.layers.length).toBeGreaterThan(50);
  });

  it('has light and dark flavors', () => {
    const light = JSON.stringify(
      buildStyle({ ...input, scheme: 'light' }).layers,
    );
    const dark = JSON.stringify(
      buildStyle({ ...input, scheme: 'dark' }).layers,
    );
    expect(light).not.toBe(dark);
  });
});

const byCode = (code: string) => REGIONS.find(r => r.code === code)!;
const hauteSavoie = byCode('74');
const isere = byCode('38');

class FakeFiles implements MapFiles {
  disk = new Set<string>();
  downloads: string[] = [];
  failUrl: string | null = null;
  rootDir = () => '/docs/maps';
  exists = async (p: string) => this.disk.has(p);
  mkdir = async () => undefined;
  remove = async (p: string) => {
    this.disk.delete(p);
  };
  move = async (a: string, b: string) => {
    this.disk.delete(a);
    this.disk.add(b);
  };
  download = async (
    url: string,
    path: string,
    onProgress: (p: number) => void,
  ) => {
    this.downloads.push(url);
    if (url === this.failUrl) throw new Error('HTTP 404');
    onProgress(0.5);
    onProgress(1);
    this.disk.add(path);
  };
}

async function store() {
  const db = new NodeSqliteDatabase();
  await migrate(db);
  const files = new FakeFiles();
  return { s: new RegionStore(files, new MetaRepository(db)), files };
}

describe('built-in regions', () => {
  it('lists the 96 metropolitan departments with sane boxes', () => {
    expect(REGIONS).toHaveLength(96);
    expect(new Set(REGIONS.map(r => r.id)).size).toBe(96);
    for (const r of REGIONS) {
      expect(r.id).toMatch(/^[0-9][0-9ab]-[a-z0-9-]+$/);
      const [w, s, e, n] = r.bbox;
      expect(w).toBeLessThan(e);
      expect(s).toBeLessThan(n);
      expect(w).toBeGreaterThan(-5.5);
      expect(e).toBeLessThan(10);
      expect(s).toBeGreaterThan(41);
      expect(n).toBeLessThan(51.2);
      expect(r.url).toBe(`${MAPS_RELEASE}/${r.id}.pmtiles`);
    }
    expect(hauteSavoie.name).toBe('Haute-Savoie');
  });

  it('searches by name without accents, or by code', () => {
    expect(searchRegions('herault').map(r => r.code)).toEqual(['34']);
    expect(searchRegions('2a').map(r => r.code)).toEqual(['2A']);
    expect(searchRegions('savoie').map(r => r.code)).toEqual(['73', '74']);
    expect(searchRegions('  ')).toHaveLength(96);
  });

  it('names font assets without spaces', () => {
    expect(fontAssetName('Noto Sans Regular', '0-255')).toBe(
      'font-Noto-Sans-Regular-0-255.pbf',
    );
  });
});

describe('region store', () => {
  it('installs a region with its fonts, once', async () => {
    const { s, files } = await store();
    const progress: number[] = [];
    const r = await s.install(hauteSavoie, p => progress.push(p));
    expect(r.path).toBe(`/docs/maps/${hauteSavoie.id}.pmtiles`);
    expect(files.disk.has(r.path)).toBe(true);
    expect(files.disk.has(`${r.path}.part`)).toBe(false);
    expect(files.disk.has('/docs/maps/fonts/Noto Sans Regular/0-255.pbf')).toBe(
      true,
    );
    expect(files.downloads.filter(u => u.endsWith('.pbf'))).toHaveLength(18);
    expect(files.downloads).toContain(
      `${MAPS_RELEASE}/font-Noto-Sans-Regular-0-255.pbf`,
    );
    expect(progress.at(-1)).toBe(1);
    await s.install(isere);
    expect(files.downloads.filter(u => u.endsWith('.pbf'))).toHaveLength(18); // fonts reused
    expect((await s.installed()).map(x => x.code)).toEqual(['74', '38']);
  });

  it('a failed download leaves nothing installed', async () => {
    const { s, files } = await store();
    files.failUrl = hauteSavoie.url;
    await expect(s.install(hauteSavoie)).rejects.toThrow('404');
    expect(await s.installed()).toEqual([]);
    expect(files.disk.has(`/docs/maps/${hauteSavoie.id}.pmtiles`)).toBe(false);
  });

  it('forgets regions whose file disappeared, and removes on request', async () => {
    const { s, files } = await store();
    await s.install(isere);
    await s.install(hauteSavoie);
    files.disk.delete(`/docs/maps/${isere.id}.pmtiles`);
    expect((await s.installed()).map(x => x.code)).toEqual(['74']);
    await s.remove(hauteSavoie.id);
    expect(await s.installed()).toEqual([]);
  });

  it('picks an installed region containing a point', async () => {
    const { s } = await store();
    await s.install(isere);
    await s.install(hauteSavoie);
    expect((await s.regionFor(45.92, 6.87))?.code).toBe('74'); // Chamonix
    expect((await s.regionFor(45.19, 5.72))?.code).toBe('38'); // Grenoble
    expect(await s.regionFor(48.85, 2.35)).toBeNull(); // Paris
  });
});
