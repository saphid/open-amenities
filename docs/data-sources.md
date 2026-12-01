# Data sources

Research date: 1 December 2026. Every source below was fetched on that date. Spot checks used
Dunlop/Charnwood ACT (-35.194, 149.020) and Sydney CBD (-33.869, 151.209), each with a 3 km radius.

## Summary and ranking

| Rank | Source | Licence | Keyless | Verdict |
|---|---|---|---|---|
| 1 | ACT Government Drinking Fountain Assets (`xfiz-thuk`) | CC BY 4.0 (ACT) | Yes | **Integrated** |
| 2 | ACT Government Public Toilet Assets (`5ba7-2j7e`) | CC BY 4.0 (ACT) | Yes | **Integrated** |
| 3 | Brisbane City Council park drinking fountains and public toilets | CC BY 4.0 | Yes | Next candidate. Same integration pattern. |
| 4 | National Public Toilet Map (Dept of Health, Disability and Ageing) | Bespoke terms; data.gov.au also labels it CC BY 3.0 AU | Yes | Deferred. Best national coverage, but bespoke obligations and a 12 MB bulk file. |
| 5 | City of Melbourne drinking fountains and public toilets | CC BY | Yes | Possible, but last modified in 2021. Low value over OSM. |
| 6 | OpenStreetMap via Overpass | ODbL 1.0 | Yes | Existing primary source |
| — | City of Sydney drinking fountains | Not stated / "All rights reserved" on the web map | Yes | Excluded: licence unclear |
| — | Refuge Restrooms API | No data licence published | Yes | Excluded: licence unclear, crowd-sourced, US-centric |
| — | Wikidata | CC0 | Yes | Excluded: 6 Australian drinking fountains in total |
| — | TapIt (tapit.com.au) | n/a | n/a | Excluded: the domain now serves a parked ad page |
| — | Refill (City to Sea, refill.org.uk) | Proprietary app, no open data | n/a | Excluded |

ACT is CC BY 4.0. Showing it next to ODbL OSM data in a combined public map is fine if both are
attributed; the app does this. We do not write ACT data back into OSM. Importing it into OSM would need
an explicit waiver and the OSM import process.

## Source details

### 1–2. ACT Government City Services asset registers (integrated)

- **Endpoints (Socrata SODA 2.1, JSON):**
  - Fountains: `https://www.data.act.gov.au/resource/xfiz-thuk.json`
  - Toilets: `https://www.data.act.gov.au/resource/5ba7-2j7e.json`
  - Spatial query: `?$where=within_circle(the_geom,LAT,LON,METRES)&$limit=2000`
  - Authoritative ArcGIS FeatureServers (same data):
    `services1.arcgis.com/E5n4f1VY84i0xSjy/.../ACTGOV_Drinking_Fountain_Assets` and `.../ACTGOV_Public_Toilet_Assets`
- **Old ID:** the previous "Drinking Fountains" dataset `8eg4-uskm` returns `dataset.missing`. `xfiz-thuk` replaces it.
  `ndkf-hf56` (fountains) and `qikj-25dq` (toilets) are map views of the same data.
- **Licence:** the Socrata metadata leaves the licence blank. The owning ArcGIS items (`3402be5e…`, `5fbbda15…`, owner
  `cityoperationsactgov`) state "Creative Commons By Attribution 4.0 (Australian Capital Territory)".
  Required attribution: "Includes ACT Government data · CC BY 4.0".
- **Coverage and counts:**
  - Fountains: 267 rows (249 ACTIVE). Sub-types: 200 standard, 60 refill stations, 7 with a dog bowl.
  - Toilets: 229 rows (224 ACTIVE).
  - Scope: City Services and Parks assets only. Private, federal and other-directorate assets are excluded.
- **Freshness:** a rolling asset register.
  - Fountains: last modified 8 Nov 2026.
  - Toilets: last modified 7 Sep 2026.
  - Each row has a `last_edited_date`.
- **Accessibility fields:**
  - Fountains: `disabled_access`, `asset_sub_type` (refill station → bottle refill) and `dog_bowl`.
  - Toilets: `disabled_cubicle`, `toilet_access` and the cubicle counts, including unisex.
  - `toilet_access` holds hours and access conditions:
    - 24 HOURS
    - AEST 7AM–8PM / AEDT 7AM–10PM
    - sports bookings only
    - reserve hours
    - key supplied by agency
    - not public
  - Neither dataset has fee or changing-table fields.
- **Limits and auth:** no key needed. Socrata throttles anonymous traffic from a shared pool. The app caches each
  ~1 km cell for 24 h and serves stale copies for up to 30 days, so traffic is a few requests a day.
- **Spot check, Dunlop (3 km):**
  - Fountains: Charnwood Shopping Centre refill station and Charnwood local shops fountain.
  - Toilets: **Buncle Place Neighbourhood Park, Dunlop (-35.19408, 149.02016)**, plus Charnwood shops, Charnwood
    playing field and Latham.
  - No ACT fountain or tap is registered in Dunlop proper.

### 3. Brisbane City Council

- **Endpoints:** Opendatasoft v2.1, keyless.
  - `https://data.brisbane.qld.gov.au/api/explore/v2.1/catalog/datasets/park-drinking-fountain-tap-locations/records`
  - `https://data.brisbane.qld.gov.au/api/explore/v2.1/catalog/datasets/public-toilets-in-brisbane/records`
  - Also on ArcGIS: item `0183f20d…`.
- **Licence:** CC BY 4.0.
- **Counts:** 2,099 park drinking fountains and taps (modified 9 Sep 2026); 585 toilets (modified 30 Nov 2026).
- **Next step:** add as a second supplementary source. Reuse the bounds gate, the per-cell cache and the 25 m dedupe.

### 4. National Public Toilet Map

- **Endpoints:**
  - `data.gov.au` dataset `national-public-toilet-map`: a daily CSV whose filename changes each day, e.g.
    `toiletmapexport_261201_074429.csv`. 12.1 MB, 25,686 rows, last modified 30 Nov 2026.
  - NSW Spatial Services mirror: `portal.data.nsw.gov.au/arcgis/rest/services/Hosted/National_Public_Toilet_Map/FeatureServer`.
    Supports spatial queries, keyless. 23,583 rows, so it lags the CSV.
- **Licence:** data.gov.au tags it CC BY 3.0 AU, but the description sets out separate terms:
  - publishing and building derivative products are permitted, but **no sublicensing**;
  - you must update "as soon as reasonably practicable" after each upstream update;
  - you must show a no-warranty disclaimer to users;
  - the Commonwealth may vary or terminate the terms on notice.

  Redistribution is allowed, but these duties go beyond attribution. Record this decision before integrating.
- **Fields (the richest of any source):**
  - access: `KeyRequired`, `MLAK24`, `PaymentRequired`, `Accessible`, `Ambulant`, `LHTransfer`/`RHTransfer`
  - changing: `BabyChange`, `AdultChange`, `ChangingPlaces`
  - hours: `OpeningHours`
  - other: `Unisex`/`AllGender`, `DrinkingWater`, `Shower`, `URL` (toiletmap.gov.au facility page)
- **Spot checks:**
  - Dunlop: 5 toilets, including "Dunlop Buncle Place", 16 m from the search point.
  - Sydney CBD: 179 toilets.
- **Why deferred:** bulk-only from the authoritative source, too big to parse per request in a Worker, and the
  licence needs an explicit decision. Plan: a scheduled job builds a per-cell index in KV/R2 or SQLite, filtered
  to the facilities, and the Worker reads only that index.

### 5. City of Melbourne

- **Endpoints:** `data.melbourne.vic.gov.au` Opendatasoft datasets `drinking-fountains` (338 rows) and
  `public-toilets` (74 rows).
- **Licence:** CC BY.
- **Freshness:** both last modified 30 Sep 2021.
- **Fields:** toilets have `wheelchair`, `baby_facil` and male/female.
- **Verdict:** low priority, as the data is stale and OSM coverage of central Melbourne is dense.

### 6. OpenStreetMap (existing)

- **Endpoints:** Overpass mirrors `maps.mail.ru`, then `overpass-api.de`.
- **Licence:** ODbL 1.0.
- **Live counts on 1 Dec 2026, before this change:** Dunlop 5 (2 toilets, 3 water); Sydney CBD 569 (262 toilets, 307 water).

### Excluded

- **City of Sydney drinking fountains:**
  - FeatureServer `services1.arcgis.com/cNVyNtjGVZybOQWZ/.../Drinking_fountains`, 273 rows.
  - The item licence is blank and the web map says "All rights reserved". data.nsw lists it as "notspecified".
  - Re-check if the City publishes it under CC BY.
- **Refuge Restrooms:**
  - `refugerestrooms.org/api/v1/restrooms/by_location` works keyless.
  - The code is open source, but there is no data licence.
  - Results near Sydney are sparse and include cafés and bars.
- **Wikidata:** SPARQL found 6 Australian drinking fountains (Q813966) and 0 public toilets (Q1501622) with
  coordinates. Too few to matter.
- **TapIt / Refill:** neither publishes open data. tapit.com.au now redirects to an ad network.

## Integration design (implemented for ACT)

- **Gating:** the ACT source is called only when the shared ~1 km cell centre is inside an ACT bounding box. Other
  areas make no extra requests.
- **Query:** `within_circle(the_geom, cell, 4000 m)` against both datasets, mirroring the 4 km Overpass query. The
  result is then filtered to 3 km around the caller's rounded centre, like OSM.
- **Cache:** `act:v1:<cell>` with a 24 h TTL. On a source error, a cached copy up to 30 days old is used, with a notice.
- **Outages:**
  - If ACT fails and nothing is cached, OSM results are still returned, with the notice "ACT Government data could
    not be loaded".
  - If OSM fails, the request still fails. ACT-only results are never presented as complete coverage.
- **Normalisation:**
  - Inactive assets are dropped, as are toilets marked "NOT ACCESSIBLE TO THE PUBLIC".
  - Sports-booking and key access become `restricted`.
  - "24 HOURS" becomes `24/7` with `aroundTheClock`.
  - Refill stations set `bottle: yes`.
  - `disabled_access` / `disabled_cubicle` map to `wheelchair`.
- **Dedupe:** an ACT point is dropped if an OSM point of the same kind is within 25 m. OSM wins because users can
  correct it.
- **Provenance:**
  - Every facility now has `source: 'osm' | 'actgov'`.
  - ACT IDs are `actgov/<asset_id>:<kind>`.
  - `sourceUrl` points to the ACT row (`…/resource/<dataset>.json?asset_id=…`).
  - The detail view labels the link and edit date by source.
  - The result `attribution` and the list footnote add "Includes ACT Government data · CC BY 4.0" when ACT places
    are shown.

### Dedupe and merge for future sources

1. Use the same `extraPlaces` pattern: a bounds gate, a per-cell cache with a long TTL and a stale fallback, and a
   notice on failure.
2. Dedupe each new source against OSM first, then against sources already merged, using the same 25 m same-kind rule.
   Raise the radius to about 50 m for NPTM toilets, whose points are often geocoded addresses.
3. Do not merge fields across sources. Show one record per facility and keep the source link. A possible
   improvement is to show "also listed in …" on the surviving OSM record.
