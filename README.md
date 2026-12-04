# SurfTrack

SurfTrack pairs the existing frontend with a persistent API for logging surfing activity and collecting opt-in coastal observations for Surfrider.

## Run locally

Install Node.js 26 or newer (which includes npm). Use a local PostgreSQL database (the integration tests use PostgreSQL 16). No paid service or API key is needed.

If this checkout already has a configured backend and database, skip creating the role and database below and keep your existing environment file.

Create the application role and database once with your PostgreSQL administrator account. Run these from PowerShell if the PostgreSQL tools are on your `PATH`; otherwise use the binaries in your PostgreSQL installation or create the role and database in pgAdmin:

```powershell
createuser -h 127.0.0.1 -U postgres --login --pwprompt surftrack
createdb -h 127.0.0.1 -U postgres --owner=surftrack surftrack
```

**Terminal 1 — API**

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# For a new .env, set DATABASE_URL to the new role's actual connection URL.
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
cd frontend
npm ci
npm run dev
```

Run each terminal's commands from the repository root and keep both servers running. Once dependencies are installed, skip `npm ci` unless they change. If PowerShell blocks `npm.ps1`, use `npm.cmd` instead of `npm`.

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

## Buoy monitor

Open **Buoys** in ChadSurf, or follow **Buoy monitor** from a spot forecast. The monitor uses the contributed Vigie Spot simulator for recent readings, live updates, alerts, and demo controls. It does not replace ChadSurf's spot catalog, session logger, or research dashboard.

The [buoy runtime](./backend/iot) is part of the backend. On a fresh checkout, install its Python dependencies **once before starting the API** (PowerShell, from the repository root):

```powershell
cd backend
python -m venv .venv
& .venv/Scripts/python.exe -m pip install -r iot/requirements.txt
```

Then start ChadSurf as usual. The Node API starts and stops a private Python worker; there is no third terminal, second database, or separate IoT frontend to start. Both backend processes use the same `DATABASE_URL`. The [buoy migration](./backend/migrations/002_buoys.sql) creates the `iot` schema to keep the buoy station catalog separate from ChadSurf's public tables. Inspect the most recent readings and alerts in pgAdmin or psql:

```sql
SELECT * FROM iot.sensor_readings ORDER BY id DESC LIMIT 20;
SELECT * FROM iot.alerts ORDER BY id DESC LIMIT 20;
```

Opening a forecast automatically fetches hourly marine and weather model data from [Open-Meteo](https://open-meteo.com/en/docs/marine-weather-api), cached in PostgreSQL under `iot.conditions_hourly` for one hour. The free non-commercial API needs no key. Missing forecast values are shown as unavailable. Buoy simulations can use cached weather or run offline; their output is not a physical measurement. Keep the worker on loopback; the browser uses the main API through `/api/iot/`. For deployment, disable response buffering for the stream. The original contributed folder is not used at runtime.

## Configuration and testing

| Variable | Purpose |
| --- | --- |
| `PORT` | Loopback API port, default 3001 |
| `APP_ORIGIN` | Exact allowed browser origin, default `http://localhost:5173` |
| `DATABASE_URL` | Required PostgreSQL connection URL for the API and admin CLI |
| `BUOY_PORT` | Loopback port used by the managed buoy worker (default 8000) |
| `BUOY_PYTHON` | Optional Python executable override; defaults to the backend virtual environment when installed |
| `TEST_DATABASE_URL` | PostgreSQL connection URL for the integration test; use a separate test database |
| `SEED_DEMO_SPOTS` | Set to `1` to add the six labeled sample locations in development |
| `NODE_ENV` | Set to `production` to require HTTPS origin and Secure cookies |

From the root run `npm test --prefix backend`. Set `TEST_DATABASE_URL` in your shell first to run the integration test. Its role needs permission to create schemas in the test database; the test creates and removes only its own randomly named schema. Without that variable, only the unit tests run. In the frontend checkout run `npm test`, `npm run lint`, `npm exec -- tsc --noEmit`, and `npm run build`.

For production, terminate HTTPS at a same-origin reverse proxy and route `/api` to the loopback service. Use a restricted PostgreSQL role and your database provider's TLS configuration for remote connections. Production deployment and administrator provisioning are not included.

## What's real vs. illustrative

Accounts, favorites, sessions, questionnaire answers, and research metrics are persisted. The seeded location catalog is for demonstration; coastline geometry and imagery remain illustrative. Sea conditions are forecasts, not shoreline observations. Completed session duration estimates seawater exposure; observations do not establish pollution prevalence or water safety. Photos are previewed locally only. Public profiles, password recovery, and official dataset ingestion are not implemented.

- [Architecture and implementation plan](./BACKEND_PLAN.md)
- [HTTP API reference](./backend/API.md)
- [Future dataset integration](./DATASET_INTEGRATION.md)

The backend is a sibling of the existing frontend Git checkout. No files have been committed or pushed. If versioning the backend separately, retain its ignore rules and exclude private dataset files.
