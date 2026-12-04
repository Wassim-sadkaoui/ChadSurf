import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { Pool } from "pg";
import { one, rows, transaction, type Database, type SQLValue } from "./db.ts";
import {
  createUser,
  currentUser,
  login,
  publicUser,
  setSession,
} from "./auth.ts";
import {
  createSession,
  finishSession,
  ownedSession,
  sessionSelect,
  togglePause,
  updateSession,
} from "./sessions.ts";
import { readReport, writeReport } from "./reports.ts";
import { csv, research } from "./research.ts";
import { unavailable } from "./providers.ts";
import { ApiError, boolean, choice, object, string } from "./validation.ts";
import { forwardBuoyRequest } from "./buoys.ts";

async function body(req: IncomingMessage) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw new ApiError(415, "Expected application/json");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 32768) throw new ApiError(413, "Request too large");
    chunks.push(chunk);
  }
  let input: unknown;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "Invalid JSON");
  }
  return object(input);
}

function spotList(db: Database, q: URLSearchParams) {
  const filters: string[] = [];
  const values: SQLValue[] = [];
  for (const field of ["city", "country"]) {
    const value = q.get(field);
    if (value) {
      filters.push(`lower(${field})=lower($${values.length + 1})`);
      values.push(value);
    }
  }
  const search = q.get("q");
  if (search) {
    filters.push(
      `strpos(lower(name||' '||city||' '||country),lower($${values.length + 1}))>0`,
    );
    values.push(search);
  }
  const limit = Number(q.get("limit") ?? 100);
  const offset = Number(q.get("offset") ?? 0);
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  )
    throw new ApiError(400, "Invalid pagination");
  return rows(
    db,
    `SELECT * FROM spots ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""} ORDER BY name,id LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, offset],
  );
}

export function createApi(db: Pool, origin: string) {
  const attempts = new Map<string, { count: number; until: number }>();
  function throttle(req: IncomingMessage, area = "auth") {
    const stamp = Date.now();
    for (const [ip, entry] of attempts)
      if (entry.until <= stamp) attempts.delete(ip);
    const key = `${area}:${req.socket.remoteAddress ?? "localhost"}`;
    const entry = attempts.get(key) ?? { count: 0, until: stamp + 60000 };
    if (++entry.count > 20)
      throw new ApiError(429, "Too many attempts. Try again in a minute.");
    attempts.set(key, entry);
  }
  return createServer(async (req, res) => {
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify({ data }));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Vary", "Origin");
    try {
      const browserOrigin = req.headers.origin;
      if (browserOrigin && browserOrigin !== origin)
        throw new ApiError(403, "Origin not allowed");
      if (browserOrigin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
      }
      const method = req.method;
      if (method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        });
        return res.end();
      }
      if (
        ["POST", "PATCH", "DELETE"].includes(method ?? "") &&
        (req.headers["sec-fetch-site"] === "cross-site" ||
          (!browserOrigin &&
            req.headers.cookie &&
            req.headers["sec-fetch-site"]))
      )
        throw new ApiError(403, "Write origin not allowed");
      const url = new URL(req.url ?? "/", "http://localhost");
      if (url.pathname.startsWith("/api/iot/")) {
        if (method === "POST") throttle(req, "iot");
        return await forwardBuoyRequest(req, res, url, send);
      }
      const [, api, area, id, action, ...extra] = url.pathname.split("/");
      if (api !== "api" || extra.length)
        throw new ApiError(404, "Endpoint not found");
      if (method === "GET" && area === "health" && !id) {
        await db.query("SELECT 1");
        return send({ ok: true });
      }
      if (method === "GET" && area === "spots") {
        if (!id) return send(await spotList(db, url.searchParams));
        const spot = await one(db, "SELECT * FROM spots WHERE id=$1", [id]);
        if (!spot) throw new ApiError(404, "Spot not found");
        if (!action) return send(spot);
        if (action === "conditions")
          return send({
            weather: await unavailable.weather(id),
            marine: await unavailable.forecast(id),
            waterQuality: await unavailable.waterQuality(id),
          });
      }
      if (method === "POST" && area === "auth" && !action) {
        if (id === "logout") {
          await setSession(db, req, res);
          return send(null);
        }
        if (id === "login" || id === "register") {
          throttle(req);
          const input = await body(req);
          const userId =
            id === "register"
              ? await createUser(db, input, "SURFER")
              : await login(db, input);
          await setSession(db, req, res, userId);
          return send(
            await publicUser(db, userId),
            id === "register" ? 201 : 200,
          );
        }
      }
      const user = await currentUser(db, req);
      if (!user) throw new ApiError(401, "Sign in to continue");
      const userId = user.id;
      if (
        id === "me" &&
        !action &&
        (area === "auth" || area === "users") &&
        method === "GET"
      )
        return send(user);
      if (area === "users" && id === "me" && method === "PATCH" && !action) {
        const input = await body(req);
        const updates: string[] = [];
        const values: SQLValue[] = [];
        for (const field of [
          "firstName",
          "lastName",
          "location",
          "level",
          "units",
          "publicProfile",
          "researchConsent",
        ]) {
          if (!(field in input)) continue;
          updates.push(`"${field}"=$${values.length + 1}`);
          const value = input[field];
          values.push(
            field === "publicProfile" || field === "researchConsent"
              ? boolean(value, field)
              : field === "units"
                ? choice(value, field, ["Metric", "Imperial"])
                : string(value, field, field === "location" ? 0 : 1, 120),
          );
        }
        if (updates.length)
          await db.query(
            `UPDATE users SET ${updates.join(",")} WHERE id=$${values.length + 1}`,
            [...values, userId],
          );
        return send(await publicUser(db, userId));
      }
      if (area === "favorites" && !action) {
        if (!id && method === "GET")
          return send(
            (
              await rows<{ spotId: string }>(
                db,
                'SELECT "spotId" FROM favorites WHERE "userId"=$1 ORDER BY "spotId"',
                [userId],
              )
            ).map((row) => row.spotId),
          );
        if (id && method === "POST") {
          if (!(await one(db, "SELECT 1 FROM spots WHERE id=$1", [id])))
            throw new ApiError(404, "Spot not found");
          await db.query(
            "INSERT INTO favorites VALUES ($1,$2) ON CONFLICT DO NOTHING",
            [userId, id],
          );
          return send(null);
        }
        if (id && method === "DELETE") {
          await db.query(
            'DELETE FROM favorites WHERE "userId"=$1 AND "spotId"=$2',
            [userId, id],
          );
          return send(null);
        }
      }
      if (area === "sessions") {
        if (method === "GET" && !id) {
          const status = url.searchParams.get("status");
          if (status !== null)
            choice(status, "status", ["ACTIVE", "COMPLETED", "CANCELLED"]);
          return send(
            await rows(
              db,
              sessionSelect +
                ' WHERE s."userId"=$1 AND s.status=$2 ORDER BY s.date DESC',
              [userId, status ?? "COMPLETED"],
            ),
          );
        }
        if (method === "GET" && id === "active" && !action)
          return send(
            (await one(
              db,
              sessionSelect + ` WHERE s."userId"=$1 AND s.status='ACTIVE'`,
              [userId],
            )) ?? null,
          );
        if (method === "POST" && !action && (id === "start" || id === "manual"))
          return send(
            await createSession(db, userId, await body(req), id === "start"),
            201,
          );
        if (id && method === "POST" && action === "finish")
          return send(await finishSession(db, userId, id));
        if (
          id &&
          method === "POST" &&
          (action === "pause" || action === "resume")
        )
          return send(await togglePause(db, userId, id, action === "pause"));
        if (id && action === "environmental-report") {
          if (method === "GET") {
            return send(
              await transaction(
                db,
                async (client) => {
                  await ownedSession(client, userId, id);
                  return readReport(client, id);
                },
                true,
              ),
            );
          }
          if (method === "POST" || method === "PATCH")
            return send(
              await writeReport(
                db,
                userId,
                id,
                await body(req),
                method === "PATCH",
              ),
              method === "POST" ? 201 : 200,
            );
        }
        if (id && !action) {
          if (method === "GET") return send(await ownedSession(db, userId, id));
          if (method === "PATCH")
            return send(await updateSession(db, userId, id, await body(req)));
          if (method === "DELETE") {
            const result = await db.query(
              'DELETE FROM sessions WHERE id=$1 AND "userId"=$2',
              [id, userId],
            );
            if (!result.rowCount) throw new ApiError(404, "Session not found");
            return send(null);
          }
        }
      }
      if (area === "statistics" && id === "me" && !action && method === "GET")
        return send(
          await one(
            db,
            `SELECT COUNT(*)::double precision AS total,
            COALESCE(SUM(s.duration),0)/3600 AS hours, COALESCE(AVG(s.duration),0) AS average,
            COUNT(*) FILTER (WHERE r.status='COMPLETE')::double precision AS reports
            FROM sessions s LEFT JOIN reports r ON r."sessionId"=s.id
            WHERE s."userId"=$1 AND s.status='COMPLETED'`,
            [userId],
          ),
        );
      if (area === "admin") {
        if (user.role !== "ADMIN")
          throw new ApiError(403, "Administrator access required");
        if (
          method === "GET" &&
          id &&
          !action &&
          [
            "statistics",
            "sessions",
            "environmental-reports",
            "pollution-observations",
            "spots",
            "export",
          ].includes(id)
        ) {
          const result = await transaction(
            db,
            (client) => research(client, url.searchParams, id),
            true,
          );
          if (id !== "export") return send(result);
          res.writeHead(200, {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="surftrack-research.csv"',
          });
          return res.end(csv(result as Record<string, unknown>[]));
        }
      }
      throw new ApiError(404, "Endpoint not found");
    } catch (error) {
      const code = error instanceof ApiError ? error.status : 500;
      if (code === 500) console.error(error);
      res.writeHead(code, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(
        JSON.stringify({
          error: {
            message:
              error instanceof ApiError
                ? error.message
                : "Unexpected server error",
          },
        }),
      );
    }
  });
}
