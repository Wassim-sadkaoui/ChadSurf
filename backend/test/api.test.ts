import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { test } from "node:test";
import { createApi } from "../src/api.ts";
import { one, openDatabase, seedCatalog } from "../src/db.ts";
import { createUser } from "../src/auth.ts";

const testDatabase = process.env.TEST_DATABASE_URL;
test(
  "account, persistent session, observation and research workflow",
  {
    skip: testDatabase
      ? false
      : "Set TEST_DATABASE_URL to run the PostgreSQL integration test",
  },
  async (t) => {
    const schema = "surftrack_test_" + randomUUID().replaceAll("-", "");
    const setup = new Pool({
      connectionString: testDatabase,
      connectionTimeoutMillis: 5000,
    });
    let schemaCreated = false;
    t.after(async () => {
      try {
        if (schemaCreated) await setup.query(`DROP SCHEMA "${schema}" CASCADE`);
      } finally {
        await setup.end();
      }
    });
    await setup.query(`CREATE SCHEMA "${schema}"`);
    schemaCreated = true;
    const db = await openDatabase(testDatabase, schema);
    t.after(() => db.end());
    await seedCatalog(db);
    const server = createApi(db, "http://localhost:5173");
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(
      () => new Promise<void>((resolve) => server.close(() => resolve())),
    );
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test address");
    const url = `http://127.0.0.1:${address.port}/api/`;
    async function call(
      route: string,
      status: number,
      method = "GET",
      payload?: unknown,
      cookie?: string,
      origin?: string,
    ) {
      const headers: Record<string, string> = {};
      if (payload !== undefined) headers["Content-Type"] = "application/json";
      if (cookie) headers.Cookie = cookie;
      if (origin) headers.Origin = origin;
      const response = await fetch(url + route, {
        method,
        headers,
        body: payload === undefined ? undefined : JSON.stringify(payload),
      });
      const raw = await response.text();
      assert.equal(response.status, status, `${method} ${route}: ${raw}`);
      return {
        data: response.headers.get("content-type")?.startsWith("text/csv")
          ? raw
          : JSON.parse(raw).data,
        cookie: response.headers.get("set-cookie")?.split(";")[0],
        raw,
      };
    }
    const password = "strong test password";
    const user = {
      firstName: "A",
      lastName: "Surfer",
      email: "surfer@example.test",
      password,
      role: "ADMIN",
    };
    const spotId = "la-graviere";
    await call("auth/me", 401);
    await call("sessions", 401);
    const registered = await call("auth/register", 201, "POST", user);
    assert.equal(registered.data.role, "SURFER");
    assert.equal(registered.data.password, undefined);
    assert.notEqual(
      (await one(db, "SELECT password FROM users"))?.password,
      password,
    );
    await call("auth/register", 409, "POST", user);
    await call("auth/login", 401, "POST", {
      email: user.email,
      password: "incorrect",
    });
    const signedIn = await call(
      "auth/login",
      200,
      "POST",
      user,
      registered.cookie,
    );
    const cookie = signedIn.cookie;
    await call("auth/me", 401, "GET", undefined, registered.cookie);
    await call("auth/me", 200, "GET", undefined, cookie);
    await call("admin/statistics", 403, "GET", undefined, cookie);
    await call(
      "users/me",
      403,
      "PATCH",
      { researchConsent: true },
      cookie,
      "https://elsewhere.test",
    );
    await call(
      "users/me",
      200,
      "PATCH",
      { researchConsent: true, role: "ADMIN" },
      cookie,
    );
    assert.equal(
      (await call("auth/me", 200, "GET", undefined, cookie)).data.role,
      "SURFER",
    );
    assert.equal((await call("spots?country=Spain", 200)).data.length, 1);
    assert.equal(
      (await call("spots?q=zarautz&country=Spain&limit=1", 200)).data[0].id,
      "zarautz",
    );
    assert.deepEqual((await call(`spots/${spotId}/conditions`, 200)).data, {
      weather: null,
      marine: null,
      waterQuality: null,
    });
    await call(`favorites/${spotId}`, 200, "POST", undefined, cookie);
    await call(`favorites/${spotId}`, 200, "POST", undefined, cookie);
    assert.deepEqual(
      (await call("favorites", 200, "GET", undefined, cookie)).data,
      [spotId],
    );
    await call(`favorites/${spotId}`, 200, "DELETE", undefined, cookie);
    const starts = await Promise.all(
      [1, 2].map(() =>
        fetch(url + "sessions/start", {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie! },
          body: JSON.stringify({ spotId }),
        }),
      ),
    );
    assert.deepEqual(starts.map((r) => r.status).sort(), [201, 409]);
    const active = (
      await call("sessions/active", 200, "GET", undefined, cookie)
    ).data;
    assert.equal(active.spotId, spotId);
    const reopened = await openDatabase(testDatabase, schema);
    try {
      assert.equal(
        (await one(reopened, "SELECT id FROM sessions"))?.id,
        active.id,
      );
    } finally {
      await reopened.end();
    }
    const other = (
      await call("auth/register", 201, "POST", {
        ...user,
        email: "other@example.test",
      })
    ).cookie;
    await call(`sessions/${active.id}`, 404, "GET", undefined, other);
    await call(`sessions/${active.id}/finish`, 404, "POST", undefined, other);
    await call(
      `sessions/${active.id}/environmental-report`,
      409,
      "POST",
      {},
      cookie,
    );
    const paused = await call(
      `sessions/${active.id}/pause`,
      200,
      "POST",
      undefined,
      cookie,
    );
    assert.ok(paused.data.pausedAt);
    assert.equal(
      (await call("sessions/active", 200, "GET", undefined, cookie)).data
        .pausedAt,
      paused.data.pausedAt,
    );
    assert.equal(
      (
        await call(
          `sessions/${active.id}/pause`,
          200,
          "POST",
          undefined,
          cookie,
        )
      ).data.pausedAt,
      paused.data.pausedAt,
    );
    const resumed = await call(
      `sessions/${active.id}/resume`,
      200,
      "POST",
      undefined,
      cookie,
    );
    assert.equal(resumed.data.pausedAt, null);
    assert.ok(resumed.data.pausedMs >= 0);
    const finished = await Promise.all(
      [1, 2].map(() =>
        call(`sessions/${active.id}/finish`, 200, "POST", undefined, cookie),
      ),
    );
    assert.equal(finished[0].data.endedAt, finished[1].data.endedAt);
    assert.equal(
      (await call("sessions/active", 200, "GET", undefined, cookie)).data,
      null,
    );
    const times = {
      spotId,
      date: "2024-06-01T23:30:00Z",
      endedAt: "2024-06-02T00:30:00Z",
    };
    await call(
      "sessions/manual",
      400,
      "POST",
      { ...times, endedAt: times.date },
      cookie,
    );
    await call(
      "sessions/manual",
      400,
      "POST",
      { ...times, date: "2024-02-30T00:00:00Z" },
      cookie,
    );
    await call(
      "sessions/manual",
      400,
      "POST",
      { ...times, endedAt: "2999-01-01T00:00:00Z" },
      cookie,
    );
    const logged = (await call("sessions/manual", 201, "POST", times, cookie))
      .data;
    assert.equal(logged.duration, 3600);
    const report = `sessions/${logged.id}/environmental-report`;
    await call(report, 400, "POST", { swimmers: -1 }, cookie);
    await call(report, 400, "POST", { swimmers: 1.5 }, cookie);
    await call(
      report,
      400,
      "POST",
      { productAnswer: "NONE", products: ["Sunscreen"] },
      cookie,
    );
    await call(
      report,
      400,
      "POST",
      { assessed: false, observations: [{ category: "Fishing gear" }] },
      cookie,
    );
    const [first, second] = await Promise.all(
      [1, 2].map(() =>
        fetch(url + report, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie! },
          body: JSON.stringify({
            swimmers: 0,
            notes: "private report text",
            assessed: true,
            observations: [{ category: "Fishing gear" }],
            productAnswer: "SELECTED",
            products: ["Sunscreen"],
          }),
        }),
      ),
    );
    assert.deepEqual([first.status, second.status].sort(), [201, 409]);
    await call(report, 404, "GET", undefined, other);
    const saved = (await call(report, 200, "GET", undefined, cookie)).data;
    assert.equal(saved.swimmers, 0);
    assert.equal(saved.surfers, null);
    assert.equal(saved.observations[0].date, logged.endedAt);
    assert.equal(
      (await call(report, 200, "PATCH", { sailing: 4 }, cookie)).data
        .observations[0].id,
      saved.observations[0].id,
    );
    assert.equal(
      (await call("statistics/me", 200, "GET", undefined, cookie)).data.reports,
      1,
    );
    const adminEmail = "admin@example.test";
    await createUser(db, { ...user, email: adminEmail }, "ADMIN");
    const admin = (
      await call("auth/login", 200, "POST", { ...user, email: adminEmail })
    ).cookie;
    const scope =
      "?from=2024-06-01T00:00:00Z&to=2024-06-02T00:00:00Z&category=Fishing+gear&city=Hossegor&country=France&reportStatus=COMPLETE";
    const analytics = (
      await call("admin/statistics" + scope, 200, "GET", undefined, admin)
    ).data;
    assert.equal(analytics.sessions, 1);
    assert.equal(analytics.exposureHours, 1);
    assert.equal(analytics.observations, 1);
    assert.equal(analytics.completionRate, 1);
    assert.equal(analytics.pollutionReportingRate, 1);
    assert.equal(analytics.activity.swimmers, 0);
    assert.equal(analytics.activity.surfers, null);
    assert.equal(analytics.activity.sailing, 4);
    assert.equal(analytics.products[0].reports, 1);
    assert.equal(analytics.seasons[0].season, "2024-Summer");
    assert.equal(
      (
        await call(
          "admin/statistics?spotId=hendaye",
          200,
          "GET",
          undefined,
          admin,
        )
      ).data.sessions,
      0,
    );
    for (const route of [
      "sessions",
      "environmental-reports",
      "pollution-observations",
      "spots",
    ]) {
      const result = await call(
        `admin/${route}${scope}`,
        200,
        "GET",
        undefined,
        admin,
      );
      assert.equal(result.data[0].spotId, spotId);
    }
    const exported = (
      await call("admin/export" + scope, 200, "GET", undefined, admin)
    ).data;
    assert.match(exported, /Fishing gear/);
    for (const privateValue of [
      logged.id,
      saved.observations[0].id,
      user.email,
      "private report text",
    ])
      assert.ok(!exported.includes(privateValue));
    await call("users/me", 200, "PATCH", { researchConsent: false }, cookie);
    assert.equal(
      (await call("admin/statistics" + scope, 200, "GET", undefined, admin))
        .data.sessions,
      0,
    );
    await call(`sessions/${logged.id}`, 200, "DELETE", undefined, cookie);
    assert.equal(
      (await one(db, "SELECT COUNT(*)::int AS count FROM observations"))?.count,
      0,
    );
    const cancel = (
      await call("sessions/start", 201, "POST", { spotId }, cookie)
    ).data.id;
    await call(
      `sessions/${cancel}`,
      200,
      "PATCH",
      { status: "CANCELLED" },
      cookie,
    );
    await call(`sessions/${cancel}/finish`, 409, "POST", undefined, cookie);
    await call("auth/logout", 200, "POST", undefined, cookie);
    await call("auth/me", 401, "GET", undefined, cookie);
  },
);
