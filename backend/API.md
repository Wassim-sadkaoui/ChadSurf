# SurfTrack HTTP API

The base path is `/api`. JSON responses have shape `{"data":…}`; errors use `{"error":{"message":"…"}}`. JSON writes use `Content-Type: application/json`. Creation returns 201, successful mutations return 200, and deletes return `{"data":null}`. Common errors: 400 invalid inputs, 401 expired/missing sign-in, 403 disallowed origin or role, 404 missing resource (also returned for another surfer's resource), 409 state or uniqueness conflict, 413 oversized body, 415 unexpected content type, 429 authentication attempt limit.

## Auth and profile

| Method/path | Input and result |
| --- | --- |
| POST /auth/register | `firstName`, `lastName`, `email`, `password` (12–256 characters); creates a SURFER and sets the session cookie |
| POST /auth/login | `email`, `password`; sets a rotating seven-day cookie and returns the account |
| POST /auth/logout | Clears and revokes current cookie |
| GET /auth/me, GET /users/me | Current account, without authentication secrets |
| PATCH /users/me | Optional `firstName`, `lastName`, `location`, `level`, `units` (Metric/Imperial), `publicProfile`, `researchConsent`. Email and role are not editable. |

The API uses opaque, hashed-at-rest tokens in an HttpOnly SameSite=Lax cookie. Production also sets Secure. Browser writes use the configured origin. Send cookies with authenticated requests.

## Catalog, favorites and sessions

| Method/path | Input and result |
| --- | --- |
| GET /health | Readiness probe |
| GET /spots | Catalog; filters `q`, `city`, `country`; `limit` 1–100 and `offset` ≥0 |
| GET /spots/:id | Catalog row with metadata, provenance and nullable coordinates |
| GET /iot/spots/:id/conditions | Hourly Open-Meteo model forecasts from the PostgreSQL cache; refreshes on demand. Times are UTC. |
| GET /spots/:id/conditions | Weather, marine and official water-quality provider values (currently null) |
| GET /favorites | List of signed-in user's favorited spot IDs |
| POST, DELETE /favorites/:spotId | Idempotent add or remove |
| POST /sessions/start | `spotId`; creates active session using server time; 409 if one already exists |
| GET /sessions/active | Current active session or null |
| POST /sessions/:id/pause, POST /sessions/:id/resume | Idempotently pauses or resumes an active session; paused time is excluded |
| POST /sessions/:id/finish | Marks active session complete using server time; repeated finish returns the first result |
| POST /sessions/manual | `spotId`, `date` (start), `endedAt`; normalized UTC, strictly increasing, no future end |
| GET /sessions | Owned sessions newest first, optional `status` (default COMPLETED) |
| GET /sessions/:id | An owned session |
| PATCH /sessions/:id | `{"status":"CANCELLED"}` for an active session, or `spotId`, `date`, `endedAt` for a completed session |
| DELETE /sessions/:id | Deletes the owner's session and dependent report, observations and products |
| GET /statistics/me | Completed session count, hours, average duration (seconds), completed report count |

Session rows include `id`, `spotId`, `date`, `endedAt`, `status`, `duration` (whole seconds excluding pauses, null until completed), `conditions` (nullable snapshot slot), timestamps, and `report` (1 if complete, else 0). Input timestamps include seconds and an explicit timezone.

## Environmental reports

`GET /sessions/:id/environmental-report` returns the owned report or null. POST creates one report per completed session; PATCH updates supplied fields. Example:

```json
{
  "status": "COMPLETE",
  "swimmers": 0,
  "surfers": null,
  "participants": 2,
  "fishing": null,
  "leisure": 1,
  "sailing": null,
  "assessed": true,
  "observations": [{"category":"Fishing gear","severity":2,"description":"Discarded line"}],
  "productAnswer": "SELECTED",
  "products": ["Sunscreen"],
  "notes": ""
}
```

Missing counts default to null (unknown); zero means explicitly counted as none. Counts are integers from 0 to 100,000. Report status is DRAFT or COMPLETE. `assessed: true` with no observations means assessed with none visible; observations require assessment. Allowed categories: Plastic & packaging, Fishing gear, Glass & metal, Oil traces, Unusual foam, Unusual water color, Other rubbish, Other. Each can occur once per report. Observations are attributed to the session end in UTC; the report preserves separate creation and update times. Severity (1–5), paired coordinates, descriptions and opaque photo references are optional; uploads are not supported. PATCH replaces observation or product lists when supplied; otherwise preserves them.

Product answer is UNKNOWN, NONE, DECLINED, or SELECTED. SELECTED requires one or more of Sunscreen, Perfume, Deodorant, Moisturizing cream, Makeup, Cigarettes, Fertilizers, Pesticides, Paints, Other, Shower products or Wetsuit cleaner. Other answers require no selections.

## Administration

ADMIN-only GET endpoints: `/admin/statistics`, `/admin/sessions`, `/admin/environmental-reports`, `/admin/pollution-observations`, `/admin/spots`, and `/admin/export`.

All use the same matched, completed session cohort, limited to currently consenting users. Supported filters: `from` inclusive and `to` exclusive (UTC-normalized session start), `spotId`, `city`, `country`, `category`, `reportStatus`. Category narrows both the completed report cohort and the observation rows. Draft answers are not exposed to researchers. Session/report table endpoints return the latest 1,000 matching records.

Statistics include distinct surfers, hours, mean duration, totals by UTC month and Northern Hemisphere meteorological season, spot exposure estimates, product selections, answer totals, and people/boat sums with non-null answer counts. Completion rate uses matching sessions; the pollution reporting rate uses only completed assessed reports. Where the denominator is zero a rate is null. A category or report-status filter changes the denominator; these conditional rates are not population estimates.

The export is a UTF-8 CSV of matching community observations. It excludes personal names, account/session/observation IDs, coordinates, contacts, notes and precise timestamps, and neutralizes spreadsheet formulas. Location and calendar day remain for analysis; this is de-identification, not a guarantee of anonymity.
