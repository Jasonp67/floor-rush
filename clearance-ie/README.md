# Clearance — Truck GPS for Ireland

Height-aware truck navigation for Irish roads, focused on Dublin. Plan routes for **12 tonne** and **18 tonne** vehicles that avoid low bridges and height barriers mapped in OpenStreetMap.

## Features

- Truck routing with vehicle height, weight, length, and width (Valhalla)
- 2,700+ OSM height restrictions across Ireland
- Colour-coded bridge map: blocked / tight / clear / unknown
- Place search (Nominatim) biased to Ireland
- Side-by-side comparison with a car shortcut when the truck route detours

## Develop

```bash
npm install
npm run dev
```

## Data

Bridge clearances come from OpenStreetMap (`maxheight`, `maxheight:physical`, height restrictors). Coverage is uneven; untagged bridges are not guaranteed clear. Always obey roadside signs.
