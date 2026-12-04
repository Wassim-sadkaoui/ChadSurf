# Dataset integration

## Existing examples and where they appear

- The spot catalog is seeded by [the database module](./backend/src/db.ts). It matches the original UI spot IDs; verified coordinates and measurements have not been provided.
- The [frontend fixtures](./ChadSurf-frontend/src/mock-data/surftrack.ts) and [demo adapter](./ChadSurf-frontend/src/services/demo-service.ts) contain sample hourly/weekly wave, tide, wind, and swell values, imagery, legacy session and research fixtures, and landing-page sample impact figures. Legacy research/session fixtures no longer power private or administrative screens.
- Dashboard, spot detail, spot cards and explorer show illustrative conditions. The coastal map uses existing demonstration layout coordinates, which are not latitude/longitude. The report and admin screens use user-generated records, never example measurements.

## Contracts

The [provider interfaces](./backend/src/providers.ts) define WeatherProvider, MarineForecastProvider, WaterQualityProvider, SurfSpotProvider and EnvironmentalDatasetProvider. Measurements carry a metric, explicit unit, nullable value, source, acquisition time and UTC observation time. Forecasts also carry the forecast validity time. Catalog spots use stable IDs, source and nullable latitude/longitude. Use null for an unavailable feed or reading; use an empty array for a successful query with no matching records.

## Connect a real source

1. Confirm the delivery format, version, license, identifiers, update frequency, units and timestamp semantics with the dataset owner. Keep raw files and credentials out of the project checkout.
2. Implement an adapter that maps source records to one of the provider interfaces. Validate coordinates, finite numbers, unit and metric mappings, timezone presence, IDs and schema revisions. Preserve source IDs and raw provenance in the dataset's own store.
3. Map source station/location IDs to verified catalog IDs. Keep different sample types, detection limits, and official/forecast/community classifications distinct. Don't convert a below-detection result to zero.
4. Replace the unavailable provider calls at the [conditions endpoint](./backend/src/api.ts) with configured providers. The current endpoint deliberately returns nulls. Add adapter tests using vetted fixtures, including missing, malformed and stale values.
5. Update the frontend API client and forecast adapter to consume the conditions endpoint. Label the source, valid time and availability. For verified locations, use provided coordinates with a real map instead of translating the demo geometry.

Application-generated reports live in the app-owned relational tables. Provide official datasets through separate, source-owned storage or read adapters once their actual schemas are known. If storing a conditions snapshot later, record its source, retrieval time and validity alongside values; never copy simulated forecast fixtures into research records.
