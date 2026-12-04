## Frontend architecture
- Keep typed demonstration datasets in `src/mock-data` and access illustrative forecasts through the browser-safe `src/services/demo-service.ts` adapter. Label all illustrative conditions explicitly.
- Use TanStack file routes in `src/routes` and presentation modules in `src/features`, not a second router or `src/pages`, to preserve route generation and metadata.
- Use the shared React provider and centralized API client for authenticated operations; private data and authorization belong to the sibling backend, not browser storage.
- Centralize visual tokens and responsive styles in `src/styles.css` and use shared shadcn controls.
- Keep illustrative SVG coast geometry and Recharts visualizations until verified geographical and environmental data are available.
