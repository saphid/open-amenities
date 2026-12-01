import { z } from 'zod';
import type { Facility, Known, Point } from '../shared/model.ts';

/**
 * ACT Government City Services asset registers on data.act.gov.au (Socrata SODA 2.1).
 * Licence: CC BY 4.0 (Australian Capital Territory), as stated on the authoritative
 * ArcGIS items 3402be5e428445b6b80454bca2ff21e4 and 5fbbda15bc254a0ead86fa34edb12e56.
 * See docs/data-sources.md.
 */
export const ACT_DATASETS = { water: 'xfiz-thuk', toilet: '5ba7-2j7e' } as const;
export const ACT_ATTRIBUTION = 'Includes ACT Government data · CC BY 4.0';
const ORIGIN = 'https://www.data.act.gov.au';
// Generous ACT bounding box. Outside it the source is never called.
const BOUNDS = { south: -35.95, north: -35.1, west: 148.75, east: 149.42 };
export function inActBounds(p: Point): boolean {
  return p.lat >= BOUNDS.south && p.lat <= BOUNDS.north && p.lon >= BOUNDS.west && p.lon <= BOUNDS.east;
}

const geom = z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number(), z.number()]) });
const text = z.string().max(500).optional();
const fountain = z.object({ the_geom: geom, asset_id: z.string().regex(/^[A-Z0-9]{1,20}$/), asset_name: text, asset_sub_type: text, location: text,
  disabled_access: text, dog_bowl: text, suburb: text, maintained_by: text, last_edited_date: text, operational_state: text });
const toilet = z.object({ the_geom: geom, asset_id: z.string().regex(/^[A-Z0-9]{1,20}$/), asset_name: text, asset_sub_type: text, location: text,
  disabled_cubicle: text, unisex_cubicle_number: text, toilet_access: text, suburb: text, maintained_by: text, last_edited_date: text, operational_state: text });
export const fountainRows = z.array(fountain).max(5000);
export const toiletRows = z.array(toilet).max(5000);

const title = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/\bAct\b/g, 'ACT');
const disabled = (v?: string): Known => v === 'DISABLED ACCESS' ? 'yes' : v === 'NO DISABLED ACCESS' ? 'no' : 'unknown';
const editedAt = (v?: string) => v && Number.isFinite(new Date(v).getTime()) ? new Date(v).toISOString() : null;
const point = (g: z.infer<typeof geom>) => ({ lon: g.coordinates[0], lat: g.coordinates[1] });
const valid = (p: Point) => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 85 && Math.abs(p.lon) <= 180;
export const rowUrl = (dataset: string, assetId: string) => `${ORIGIN}/resource/${dataset}.json?asset_id=${assetId}`;

export function normalizeActFountain(r: z.infer<typeof fountain>): Facility[] {
  const p = point(r.the_geom);
  if (!valid(p) || r.operational_state !== 'ACTIVE') return [];
  const refill = /REFILL/.test(r.asset_sub_type ?? '');
  return [{ id: `actgov/${r.asset_id}:water`, kind: 'water', name: r.asset_name ? title(r.asset_name) : 'Drinking fountain', ...p,
    access: 'public', accessNote: 'Public asset listed by ACT Government City Services', fee: 'no',
    wheelchair: disabled(r.disabled_access), changingTable: 'unknown', genderNeutral: 'unknown', bottle: refill ? 'yes' : 'unknown',
    key: null, hours: null, aroundTheClock: false,
    description: [r.asset_sub_type && title(r.asset_sub_type), r.dog_bowl === 'DOG BOWL' ? 'Dog bowl' : '', r.location && title(r.location)].filter(Boolean).join(' · ') || null,
    operator: r.maintained_by ? `ACT Government (${title(r.maintained_by)})` : 'ACT Government', source: 'actgov',
    sourceUrl: rowUrl(ACT_DATASETS.water, r.asset_id), sourceCheckedAt: null, sourceEditedAt: editedAt(r.last_edited_date) }];
}

export function normalizeActToilet(r: z.infer<typeof toilet>): Facility[] {
  const p = point(r.the_geom);
  const access = r.toilet_access ?? '';
  if (!valid(p) || r.operational_state !== 'ACTIVE' || access === 'NOT ACCESSIBLE TO THE PUBLIC') return [];
  const keyed = /KEY/.test(access), bookings = /BOOKING/.test(access);
  const restricted = keyed || bookings;
  const always = access === '24 HOURS';
  const hours = always ? '24/7' : /AM|PM|HOURS/.test(access) ? title(access).replace(/\bAest\b/g, 'AEST').replace(/\bAedt\b/g, 'AEDT') : null;
  return [{ id: `actgov/${r.asset_id}:toilet`, kind: 'toilet', name: r.asset_name ? title(r.asset_name) : 'Public toilet', ...p,
    access: restricted ? 'restricted' : access ? 'public' : 'unknown',
    accessNote: [access ? `Access: ${title(access)}` : 'Access not recorded', 'Listed by ACT Government City Services'].join(' · '),
    fee: 'unknown', wheelchair: disabled(r.disabled_cubicle), changingTable: 'unknown',
    genderNeutral: Number(r.unisex_cubicle_number) > 0 ? 'yes' : 'unknown', bottle: 'unknown',
    key: keyed ? 'Key supplied by agency' : null, hours, aroundTheClock: always,
    description: [r.asset_sub_type && title(r.asset_sub_type), r.location && title(r.location)].filter(Boolean).join(' · ') || null,
    operator: r.maintained_by ? `ACT Government (${title(r.maintained_by)})` : 'ACT Government', source: 'actgov',
    sourceUrl: rowUrl(ACT_DATASETS.toilet, r.asset_id), sourceCheckedAt: null, sourceEditedAt: editedAt(r.last_edited_date) }];
}

/** Socrata query for every row within `radius` metres of `center`. */
export function actQueryUrl(dataset: string, center: Point, radius: number): string {
  const url = new URL(`${ORIGIN}/resource/${dataset}.json`);
  url.searchParams.set('$where', `within_circle(the_geom,${center.lat},${center.lon},${radius})`);
  url.searchParams.set('$limit', '2000');
  return url.toString();
}

export async function fetchActPlaces(center: Point, radius: number, getJson: (url: string) => Promise<unknown>): Promise<Facility[]> {
  const [water, toilets] = await Promise.all([getJson(actQueryUrl(ACT_DATASETS.water, center, radius)), getJson(actQueryUrl(ACT_DATASETS.toilet, center, radius))]);
  return [...fountainRows.parse(water).flatMap(normalizeActFountain), ...toiletRows.parse(toilets).flatMap(normalizeActToilet)];
}
