import { one, rows, type Database, type SQLValue } from "./db.ts";
import { categories, countFields } from "./reports.ts";
import { choice, instant } from "./validation.ts";

function researchScope(query: URLSearchParams) {
  const filters = ["s.status='COMPLETED'", 'u."researchConsent"'];
  const values: SQLValue[] = [];
  for (const [key, column] of [
    ["from", "s.date"],
    ["to", "s.date"],
    ["spotId", 's."spotId"'],
    ["city", "p.city"],
    ["country", "p.country"],
    ["reportStatus", "r.status"],
  ] as const) {
    const value = query.get(key);
    if (!value) continue;
    values.push(
      key === "from" || key === "to"
        ? instant(value, key)
        : key === "reportStatus"
          ? choice(value, key, ["COMPLETE", "DRAFT"])
          : value,
    );
    const operator = key === "from" ? ">=" : key === "to" ? "<" : "=";
    filters.push(`${column}${operator}$${values.length}`);
  }
  const category = query.get("category");
  if (category) {
    values.push(choice(category, "category", categories));
    filters.push(
      `r.status='COMPLETE' AND EXISTS (SELECT 1 FROM observations x WHERE x."sessionId"=s.id AND x.category=$${values.length})`,
    );
  }
  return {
    source: `FROM sessions s JOIN users u ON u.id=s."userId" JOIN spots p ON p.id=s."spotId"
      LEFT JOIN reports r ON r."sessionId"=s.id WHERE ${filters.join(" AND ")}`,
    values,
    category,
  };
}

const day = "to_char(s.date AT TIME ZONE 'UTC','YYYY-MM-DD')";
const month = "to_char(s.date AT TIME ZONE 'UTC','YYYY-MM')";
const monthNumber = "EXTRACT(MONTH FROM s.date AT TIME ZONE 'UTC')";
const season = `(EXTRACT(YEAR FROM s.date AT TIME ZONE 'UTC')::int + CASE WHEN ${monthNumber}=12 THEN 1 ELSE 0 END)::text
  || '-' || CASE WHEN ${monthNumber} IN (12,1,2) THEN 'Winter'
  WHEN ${monthNumber} BETWEEN 3 AND 5 THEN 'Spring'
  WHEN ${monthNumber} BETWEEN 6 AND 8 THEN 'Summer' ELSE 'Autumn' END`;

export async function research(
  db: Database,
  query: URLSearchParams,
  view: string,
) {
  const { source, values, category } = researchScope(query);
  const all = (columns: string, suffix = "") =>
    rows(db, `SELECT ${columns} ${source} ${suffix}`, values);
  const scoped = `WITH scoped AS (SELECT s.id,s."spotId",p.name,p.city,p.country ${source} AND r.status='COMPLETE')`;
  const observations = () =>
    rows(
      db,
      `${scoped} SELECT o.id,t."spotId",t.name,t.city,t.country,
      to_char(o.date AT TIME ZONE 'UTC','YYYY-MM-DD') AS date,o.category,1 AS count,'Community observation' AS status
      FROM scoped t JOIN observations o ON o."sessionId"=t.id
      ${category ? `WHERE o.category=$${values.length + 1}` : ""}
      ORDER BY date DESC,o.id`,
      category ? [...values, category] : values,
    );
  switch (view) {
    case "sessions":
      return all(
        `s."spotId",${day} AS date,s.duration,r.status AS "reportStatus"`,
        "ORDER BY s.date DESC LIMIT 1000",
      );
    case "environmental-reports":
      return all(
        `s."spotId",${day} AS date,r.status,r.assessed::int AS assessed,r."productAnswer",${countFields.map((field) => `r.${field}`).join(",")}`,
        "AND r.status='COMPLETE' ORDER BY s.date DESC LIMIT 1000",
      );
    case "pollution-observations":
    case "export":
      return observations();
    case "spots":
      return all(
        'p.id AS "spotId",p.name,p.city,p.country,COUNT(*)::double precision AS sessions,SUM(s.duration)/3600 AS "exposureHours"',
        "GROUP BY p.id ORDER BY sessions DESC",
      );
  }
  const totals = await one<{
    sessions: number;
    reports: number;
    assessed: number;
    reportingPollution: number;
    exposureHours: number;
    averageDuration: number;
    surfers: number;
  }>(
    db,
    `SELECT COUNT(*)::double precision AS sessions,COALESCE(SUM(s.duration),0)/3600 AS "exposureHours",
    COALESCE(AVG(s.duration),0) AS "averageDuration",COUNT(DISTINCT s."userId")::double precision AS surfers,
    COUNT(*) FILTER (WHERE r.status='COMPLETE')::double precision AS reports,
    COUNT(*) FILTER (WHERE r.status='COMPLETE' AND r.assessed)::double precision AS assessed,
    COUNT(*) FILTER (WHERE r.status='COMPLETE' AND r.assessed AND EXISTS
      (SELECT 1 FROM observations o WHERE o."sessionId"=s.id))::double precision AS "reportingPollution"
      ${source}`,
    values,
  );
  if (!totals) throw new Error("Missing research totals");
  const grouped = (key: string, label: "month" | "season") =>
    all(
      `${key} AS ${label},COUNT(*)::double precision AS sessions,
      SUM(s.duration)/3600 AS hours,COUNT(*) FILTER (WHERE r.status='COMPLETE')::double precision AS reports`,
      `GROUP BY ${label} ORDER BY ${label}`,
    );
  const observationRows = await observations();
  const counts = new Map<string, number>();
  for (const row of observationRows) {
    const name = String(row.category);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return {
    ...totals,
    observations: observationRows.length,
    observationRows,
    completionRate: totals.sessions ? totals.reports / totals.sessions : null,
    pollutionReportingRate: totals.assessed
      ? totals.reportingPollution / totals.assessed
      : null,
    months: await grouped(month, "month"),
    seasons: await grouped(season, "season"),
    spots: await all(
      'p.id AS "spotId",p.name,SUM(s.duration)/3600 AS "exposureHours"',
      "GROUP BY p.id",
    ),
    categories: [...counts].map(([name, value]) => ({ name, value })),
    products: await rows(
      db,
      `${scoped} SELECT product,COUNT(*)::double precision AS reports
        FROM scoped t JOIN products x ON x."sessionId"=t.id GROUP BY product`,
      values,
    ),
    productAnswers: await all(
      'r."productAnswer",COUNT(*)::double precision AS reports',
      `AND r.status='COMPLETE' GROUP BY r."productAnswer"`,
    ),
    activity: (
      await all(
        countFields
          .map(
            (field) =>
              `SUM(r.${field})::double precision AS ${field},COUNT(r.${field})::double precision AS "${field}Answered"`,
          )
          .join(","),
        "AND r.status='COMPLETE'",
      )
    )[0],
  };
}

export function csv(rows: Record<string, unknown>[]) {
  const fields = [
    "name",
    "city",
    "country",
    "date",
    "category",
    "count",
    "status",
  ];
  const cell = (value: unknown) => {
    const text = String(value ?? "");
    return (
      '"' +
      (/^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  };
  return (
    [
      fields.join(","),
      ...rows.map((row) => fields.map((field) => cell(row[field])).join(",")),
    ].join("\r\n") + "\r\n"
  );
}
