# SurfTrack backend plan

The frontend checkout is on main with an existing untracked npm lockfile. It uses TanStack Start file routes, React, Recharts and shared shadcn controls. No authentication, database or API configuration exists. Exploration and forecasting use bundled examples; session tracking, favorites, profile, questionnaire and research views rely on component state or mock data.

1. Add a sibling TypeScript API, schema and local catalog seed.
2. Add cookie authentication, owner-scoped operations, lifecycle rules and report validation.
3. Query consented research data and offer a CSV export without identifiers or free text.
4. Wire existing screens through one API client; preserve routes and styles.
5. Document provider contracts and run integration and frontend checks.

The backend uses Node's HTTP server with PostgreSQL and the `pg` driver. Numbered SQL migrations run transactionally under an advisory lock. Foreign keys and a partial unique index enforce ownership and the single-active-session invariant; row locks serialize edits that affect the same session and its report. Research reads use a consistent snapshot. Production traffic should use a same-origin HTTPS reverse proxy. Raw reports remain private; shared research uses only consented records. Store timestamps as `timestamptz`, group analytics in UTC, and calculate duration from server-authoritative times.
