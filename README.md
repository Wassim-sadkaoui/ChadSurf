# SurfTrack

SurfTrack pairs the existing frontend with a persistent API for logging surfing activity and collecting opt-in coastal observations for Surfrider.

## Run locally

Install Node.js 26 or newer and Bun. Use a local PostgreSQL database (the integration tests use PostgreSQL 16). No paid service or API key is needed.

Create the application role and database once with your PostgreSQL administrator account. Run these from PowerShell if the PostgreSQL tools are on your `PATH`; otherwise use the binaries in your PostgreSQL installation or create the role and database in pgAdmin:

```powershell
createuser -h 127.0.0.1 -U postgres --login --pwprompt surftrack
createdb -h 127.0.0.1 -U postgres --owner=surftrack surftrack
```

**Terminal 1 — API**

```powershell
cd backend
Copy-Item .env.example .env # first run only; keep an existing configuration
# In .env, set DATABASE_URL to the new role's actual connection URL.
npm ci
npm start
```

The API listens at `http://127.0.0.1:3001`. Startup applies unapplied numbered SQL migrations to the configured database and seeds the demonstration spot catalog if enabled. It does not insert mock accounts, sessions, observations, or measurements. URL-encode special characters in database credentials; keep `.env` private. The backend does not read or delete any database files from the earlier local prototype.

If this Windows checkout already has an app-local PostgreSQL cluster in `backend/data/postgres`, keep its existing `.env` and skip creating another database. After a reboot, start that cluster from the backend directory before starting the API:

```powershell
& 'C:/Program Files/PostgreSQL/16/bin/pg_ctl.exe' -D data/postgres -l data/postgres.log -w start
```

This cluster uses loopback port 55437 and is separate from the system PostgreSQL service.

**Terminal 2 — frontend**

```powershell
cd ChadSurf-frontend
bun install --frozen-lockfile
bun run dev
```

Open **http://localhost:5173**. In development Nitro proxies `/api` to port 3001. If changing ports, change the proxy target and/or `APP_ORIGIN` to match. Use `localhost` consistently in the browser.

1. Open **Profile** to register; registration signs you in.
2. Explore spots, start a session and finish it. Reloading while active restores the timer and any pause from the server.
3. Add an environmental report, then open **My sessions** or **My impact**.
4. Opt in under **Profile → Research consent** to include your activity in authorized research views. Opting out removes it from future views and exports, not previously downloaded files.

To create a local administrator, from the backend folder run:

```powershell
npm run admin -- researcher@example.test Coastal Researcher
```

Enter a unique password of at least 12 characters when prompted. Sign out of the surfer account, sign in as the administrator, and use **Surfrider research** to view/filter statistics and download CSV. The CLI is disabled in production; there is no public role elevation endpoint.

## Configuration and testing

| Variable | Purpose |
| --- | --- |
| `PORT` | Loopback API port, default 3001 |
| `APP_ORIGIN` | Exact allowed browser origin, default `http://localhost:5173` |
| `DATABASE_URL` | Required PostgreSQL connection URL for the API and admin CLI |
| `TEST_DATABASE_URL` | PostgreSQL connection URL for the integration test; use a separate test database |
| `SEED_DEMO_SPOTS` | Set to `1` to add the six labeled sample locations in development |
| `NODE_ENV` | Set to `production` to require HTTPS origin and Secure cookies |

From the root run `npm test --prefix backend`. Set `TEST_DATABASE_URL` in your shell first to run the integration test. Its role needs permission to create schemas in the test database; the test creates and removes only its own randomly named schema. Without that variable, only the unit tests run. In the frontend checkout run `bun run test`, `bun run lint`, `bunx --no-install tsc --noEmit`, and `bun run build`.

For production, terminate HTTPS at a same-origin reverse proxy and route `/api` to the loopback service. Use a restricted PostgreSQL role and your database provider's TLS configuration for remote connections. Production deployment and administrator provisioning are not included.

## What's real vs. illustrative

Accounts, favorites, sessions, questionnaire answers, and research metrics are persisted. The seeded location catalog is for demonstration; coastline geometry, imagery, and displayed forecasts remain illustrative. Completed session duration estimates seawater exposure; observations do not establish pollution prevalence or water safety. Photos are previewed locally only. Public profiles, password recovery, and official dataset ingestion are not implemented.

- [Architecture and implementation plan](./BACKEND_PLAN.md)
- [HTTP API reference](./backend/API.md)
- [Future dataset integration](./DATASET_INTEGRATION.md)

The backend is a sibling of the existing frontend Git checkout. No files have been committed or pushed. If versioning the backend separately, retain its ignore rules and exclude private dataset files.
