import { buildStyle, OSM_ATTRIBUTION } from '../src/maps/style';
import {
  CatalogError,
  RegionStore,
  parseCatalog,
  type Catalog,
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

const catalog: Catalog = {
  version: 1,
  fonts: {
    baseUrl: 'https://maps.example/fonts',
    fontstacks: ['Noto Sans Regular', 'Noto Sans Medium'],
    ranges: ['0-255', '256-511'],
  },
  regions: [
    {
      id: 'alpes-nord',
      name: 'Alpes du Nord',
      bbox: [5.5, 44.9, 7.2, 46.5],
      url: 'https://maps.example/alpes-nord.pmtiles',
      bytes: 300e6,
      maxzoom: 14,
    },
    {
      id: 'chamonix',
      name: 'Chamonix',
      bbox: [6.7, 45.8, 7.1, 46.0],
      url: 'https://maps.example/chamonix.pmtiles',
      bytes: 40e6,
      maxzoom: 14,
    },
  ],
};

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
  fetchJson = async () => catalog;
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
  const s = new RegionStore(files, new MetaRepository(db));
  await s.setCatalogUrl('https://maps.example/catalog.json');
  return { s, files };
}

describe('regions', () => {
  it('validates catalogs', () => {
    expect(parseCatalog(catalog).regions).toHaveLength(2);
    expect(() => parseCatalog({ version: 2 })).toThrow(CatalogError);
    expect(() =>
      parseCatalog({
        ...catalog,
        regions: [{ ...catalog.regions[0], id: '../evil' }],
      }),
    ).toThrow(CatalogError);
  });

  it('requires a catalog URL until hosting is decided', async () => {
    const { s } = await store();
    await s.setCatalogUrl('');
    await expect(s.fetchCatalog()).rejects.toThrow('no catalog');
  });

  it('installs a region with its fonts, once', async () => {
    const { s, files } = await store();
    const progress: number[] = [];
    const r = await s.install(catalog, catalog.regions[1], p =>
      progress.push(p),
    );
    expect(r.path).toBe('/docs/maps/chamonix.pmtiles');
    expect(files.disk.has('/docs/maps/chamonix.pmtiles')).toBe(true);
    expect(files.disk.has('/docs/maps/chamonix.pmtiles.part')).toBe(false);
    expect(files.disk.has('/docs/maps/fonts/Noto Sans Regular/0-255.pbf')).toBe(
      true,
    );
    expect(files.downloads.filter(u => u.endsWith('.pbf'))).toHaveLength(4);
    expect(files.downloads).toContain(
      'https://maps.example/fonts/Noto%20Sans%20Regular/0-255.pbf',
    );
    expect(progress.at(-1)).toBe(1);
    await s.install(catalog, catalog.regions[0]);
    expect(files.downloads.filter(u => u.endsWith('.pbf'))).toHaveLength(4); // fonts reused
    expect((await s.installed()).map(x => x.id)).toEqual([
      'chamonix',
      'alpes-nord',
    ]);
  });

  it('a failed download leaves nothing installed', async () => {
    const { s, files } = await store();
    files.failUrl = catalog.regions[1].url;
    await expect(s.install(catalog, catalog.regions[1])).rejects.toThrow('404');
    expect(await s.installed()).toEqual([]);
    expect(files.disk.has('/docs/maps/chamonix.pmtiles')).toBe(false);
  });

  it('forgets regions whose file disappeared, and removes on request', async () => {
    const { s, files } = await store();
    await s.install(catalog, catalog.regions[0]);
    await s.install(catalog, catalog.regions[1]);
    files.disk.delete('/docs/maps/alpes-nord.pmtiles');
    expect((await s.installed()).map(x => x.id)).toEqual(['chamonix']);
    await s.remove('chamonix');
    expect(await s.installed()).toEqual([]);
  });

  it('picks the most detailed region containing a point', async () => {
    const { s } = await store();
    await s.install(catalog, catalog.regions[0]);
    await s.install(catalog, catalog.regions[1]);
    expect((await s.regionFor(45.92, 6.87))?.id).toBe('chamonix'); // Chamonix
    expect((await s.regionFor(45.19, 5.72))?.id).toBe('alpes-nord'); // Grenoble
    expect(await s.regionFor(48.85, 2.35)).toBeNull(); // Paris
  });
});
