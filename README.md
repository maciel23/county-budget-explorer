# County Budget Explorer

A plain-language look at how county governments spend public money. Georgia is the first state. The data files are shaped so another state can be added beside it.

## Run it

```bash
npm install
npm run dev
```

Open the local address Vite prints. The app reads `public/data/georgia.json` and `public/data/counties.geojson`.

## Data

Fiscal year 2023 county figures come from the Georgia Department of Community Affairs Report of Local Government Finances layer. Population is the Census Bureau's 2023 county estimate, used only to show spending per resident.

`scripts/prepare-data.py` rebuilds those files from `data/raw/`. The raw downloads are not committed. Twenty counties left spending categories blank in the statewide file, including DeKalb and Gwinnett. The app says so instead of filling the gap.

City governments and school districts are not included.

## Add another year or state

Put a new year on each county's `years` array. The county page already draws one bar per year. A second state is a second finance file plus a map, using the same category names.
