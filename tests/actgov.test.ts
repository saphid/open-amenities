import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Store } from '../server/store';
import { OsmProvider, dedupeAgainst } from '../server/provider';
import { inActBounds, normalizeActFountain, normalizeActToilet } from '../server/actgov';
import { searchResultSchema } from '../shared/model';

const dunlop = { lat: -35.194, lon: 149.02 };
const config = { overpass: 'https://overpass.example/api', geocoder: 'https://geocoder.example/search', userAgent: 'OpenAmenities/0.1 (https://example.org)', geocodingEnabled: true };
const geom = (lat: number, lon: number) => ({ type: 'Point', coordinates: [lon, lat] });
const fountain = { the_geom: geom(-35.2053, 149.0337), asset_id: 'DRFN1', asset_name: 'CHARNWOOD SHOPPING CENTRE REFILL STATION', asset_sub_type: 'REFILL STATION', disabled_access: 'DISABLED ACCESS', dog_bowl: 'NO DOG BOWL', maintained_by: 'PM - BELCONNEN OPERATIONS', last_edited_date: '2024-01-02T00:00:00.000Z', operational_state: 'ACTIVE' };
const toilet = { the_geom: geom(-35.194077, 149.02016), asset_id: 'TOLT9', asset_name: 'BUNCLE PLACE NEIGHBOURHOOD PARK', asset_sub_type: 'AUTOMATED SYSTEM EG EXCELOO BRAND TOILET', disabled_cubicle: 'DISABLED ACCESS', unisex_cubicle_number: '1', toilet_access: '24 HOURS', operational_state: 'ACTIVE' };
const osmToiletNearBuncle = { type: 'node', id: 5, lat: -35.19409, lon: 149.02018, tags: { amenity: 'toilets' } }; // ~2 m away
const osmWater = { type: 'node', id: 6, lat: -35.19, lon: 149.02, tags: { amenity: 'drinking_water' } };

function router(act: { water?: unknown; toilet?: unknown; fail?: boolean }, osm: unknown = { elements: [osmToiletNearBuncle, osmWater] }) {
  return vi.fn(async (url: string) => {
    if (url.includes('data.act.gov.au')) {
      if (act.fail) throw new Error('offline');
      return new Response(JSON.stringify(url.includes('xfiz-thuk') ? act.water ?? [] : act.toilet ?? []));
    }
    return new Response(JSON.stringify(osm));
  });
}

let store: Store;
beforeEach(() => { store = new Store(':memory:'); });
afterEach(() => { store.db.close(); vi.unstubAllGlobals(); });

describe('ACT Government normalisation', () => {
  it('maps a refill station with provenance, accessibility and bottle filling', () => {
    const [p] = normalizeActFountain(fountain as never);
    expect(p).toMatchObject({ id: 'actgov/DRFN1:water', kind: 'water', source: 'actgov', bottle: 'yes', wheelchair: 'yes', access: 'public', name: 'Charnwood Shopping Centre Refill Station' });
    expect(p.sourceUrl).toBe('https://www.data.act.gov.au/resource/xfiz-thuk.json?asset_id=DRFN1');
  });
  it('drops inactive assets and toilets not open to the public, and marks booking/key access restricted', () => {
    expect(normalizeActFountain({ ...fountain, operational_state: 'INACTIVE' } as never)).toEqual([]);
    expect(normalizeActToilet({ ...toilet, toilet_access: 'NOT ACCESSIBLE TO THE PUBLIC' } as never)).toEqual([]);
    expect(normalizeActToilet({ ...toilet, toilet_access: 'ACCESS DURING ORGANISED SPORTS BOOKINGS' } as never)[0].access).toBe('restricted');
    expect(normalizeActToilet({ ...toilet, toilet_access: 'ACCESS BY KEY SUPPLIED BY AGENCY' } as never)[0].key).toBeTruthy();
    const [open] = normalizeActToilet(toilet as never);
    expect(open).toMatchObject({ aroundTheClock: true, hours: '24/7', genderNeutral: 'yes', access: 'public' });
  });
  it('only treats Canberra-area cells as in scope', () => {
    expect(inActBounds(dunlop)).toBe(true);
    expect(inActBounds({ lat: -33.869, lon: 151.209 })).toBe(false);
  });
  it('dedupes against OSM points of the same kind within 25 m only', () => {
    const [t] = normalizeActToilet(toilet as never);
    const near = { ...t, id: 'node/1:toilet', lat: t.lat + 0.0001 };
    const far = { ...t, id: 'node/2:toilet', lat: t.lat + 0.001 };
    expect(dedupeAgainst([near], [t])).toEqual([]);
    expect(dedupeAgainst([far], [t])).toHaveLength(1);
    expect(dedupeAgainst([{ ...near, kind: 'water' }], [t])).toHaveLength(1);
  });
});

describe('merged nearby results', () => {
  it('adds ACT places, dedupes the duplicate toilet, labels provenance and validates on the client', async () => {
    vi.stubGlobal('fetch', router({ water: [fountain], toilet: [toilet] }));
    const r = await new OsmProvider(store, config).nearby(dunlop);
    expect(r.places.map(p => p.id).sort()).toEqual(['actgov/DRFN1:water', 'node/5:toilet', 'node/6:water']);
    expect(r.places.find(p => p.id === 'node/5:toilet')?.source).toBe('osm');
    expect(r.attribution).toContain('ACT Government');
    expect(searchResultSchema.safeParse(r).success).toBe(true);
  });
  it('applies the 3 km filter to ACT places', async () => {
    const distant = { ...fountain, asset_id: 'DRFN2', the_geom: geom(-35.23, 149.02) }; // ~4 km south
    vi.stubGlobal('fetch', router({ water: [distant] }));
    expect((await new OsmProvider(store, config).nearby(dunlop)).places.some(p => p.id === 'actgov/DRFN2:water')).toBe(false);
  });
  it('keeps OSM results and adds a notice when the ACT source is down', async () => {
    vi.stubGlobal('fetch', router({ fail: true }));
    const r = await new OsmProvider(store, config).nearby(dunlop);
    expect(r.places).toHaveLength(2);
    expect(r.notices?.[0]).toContain('could not be loaded');
  });
  it('serves a stale ACT copy during an ACT outage and caches ACT data per cell', async () => {
    const fetcher = router({ water: [fountain] });
    vi.stubGlobal('fetch', fetcher);
    const p = new OsmProvider(store, config);
    await p.nearby(dunlop); await p.nearby(dunlop);
    expect(fetcher.mock.calls.filter(c => String(c[0]).includes('data.act.gov.au'))).toHaveLength(2); // one call per dataset
    store.db.prepare('UPDATE cache SET created=?').run(Date.now() - 2 * 86400000);
    vi.stubGlobal('fetch', router({ fail: true }));
    const r = await p.nearby(dunlop);
    expect(r.places.some(x => x.id === 'actgov/DRFN1:water')).toBe(true);
    expect(r.notices?.[0]).toContain('older saved copy');
  });
  it('still reports an OSM outage instead of returning only ACT places', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('data.act.gov.au') ? new Response(JSON.stringify([fountain])) : Promise.reject(new Error('offline'))));
    await expect(new OsmProvider(store, config).nearby(dunlop)).rejects.toThrow('unavailable');
  });
  it('labels OSM places cached before provenance existed', async () => {
    vi.stubGlobal('fetch', router({}));
    const p = new OsmProvider(store, config);
    await p.nearby(dunlop);
    const row = store.db.prepare("SELECT key,value FROM cache WHERE key LIKE 'near:%'").get() as { key: string; value: string };
    const old = JSON.parse(row.value); old.places = old.places.map(({ source: _, ...rest }: { source?: string }) => rest);
    store.db.prepare('UPDATE cache SET value=? WHERE key=?').run(JSON.stringify(old), row.key);
    expect((await p.nearby(dunlop)).places.every(x => x.source === 'osm')).toBe(true);
  });
  it('never calls the ACT source outside the ACT', async () => {
    const fetcher = router({ water: [fountain] });
    vi.stubGlobal('fetch', fetcher);
    await new OsmProvider(store, config).nearby({ lat: -33.869, lon: 151.209 });
    expect(fetcher.mock.calls.some(c => String(c[0]).includes('data.act.gov.au'))).toBe(false);
  });
});
