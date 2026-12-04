import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { now, one, rows, transaction, type Database } from "./db.ts";
import { ownedSession } from "./sessions.ts";
import {
  ApiError,
  boolean,
  choice,
  count,
  invalid,
  list,
  object,
  string,
  type Input,
} from "./validation.ts";

export const categories = [
  "Plastic & packaging",
  "Fishing gear",
  "Glass & metal",
  "Oil traces",
  "Unusual foam",
  "Unusual water color",
  "Other rubbish",
  "Other",
] as const;
const products = [
  "Sunscreen",
  "Perfume",
  "Deodorant",
  "Moisturizing cream",
  "Makeup",
  "Cigarettes",
  "Fertilizers",
  "Pesticides",
  "Paints",
  "Other",
  "Shower products",
  "Wetsuit cleaner",
] as const;
export const countFields = [
  "swimmers",
  "surfers",
  "participants",
  "fishing",
  "leisure",
  "sailing",
] as const;

export async function readReport(db: Database, id: string) {
  const report = await one<{ createdAt: Date }>(
    db,
    'SELECT * FROM reports WHERE "sessionId"=$1',
    [id],
  );
  if (!report) return null;
  const observations = await rows(
    db,
    'SELECT * FROM observations WHERE "sessionId"=$1 ORDER BY category',
    [id],
  );
  const selected = await rows<{ product: string }>(
    db,
    'SELECT product FROM products WHERE "sessionId"=$1 ORDER BY product',
    [id],
  );
  return {
    ...report,
    observations: observations.map((row) => ({
      ...row,
      photos: row.photos ?? [],
    })),
    products: selected.map((row) => row.product),
  };
}

function coordinate(value: unknown, bound: number) {
  if (value == null) return null;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    Math.abs(value) > bound
  )
    return invalid("Invalid coordinates");
  return value;
}

function observation(value: unknown) {
  const input = object(value);
  const category = choice(input.category, "category", categories);
  const severity = count(input.severity, "severity");
  if (severity !== null && (severity < 1 || severity > 5))
    invalid("Severity must be from 1 to 5");
  const latitude = coordinate(input.latitude, 90);
  const longitude = coordinate(input.longitude, 180);
  if ((latitude === null) !== (longitude === null))
    invalid("Provide both coordinates or neither");
  const description =
    input.description == null
      ? null
      : string(input.description, "description", 0, 2000);
  const photos = list(input.photos ?? [], "photos", (value) => {
    const ref = string(value, "photo reference");
    if (!/^[a-zA-Z0-9_-]+$/.test(ref))
      invalid("Expected an opaque photo reference");
    return ref;
  });
  return { category, severity, latitude, longitude, description, photos };
}

export function writeReport(
  db: Pool,
  userId: string,
  id: string,
  input: Input,
  edit: boolean,
) {
  return transaction(db, async (client) => {
    const session = await ownedSession(client, userId, id, true);
    if (session.status !== "COMPLETED" || !session.endedAt)
      throw new ApiError(409, "Complete the session before reporting");
    const existing = await readReport(client, id);
    if (edit && !existing) throw new ApiError(404, "Report not found");
    if (!edit && existing)
      throw new ApiError(409, "This session already has a report");
    const data: Input = { ...existing, ...input };
    const assessed = boolean(data.assessed ?? false, "assessed");
    const status = choice(data.status ?? "COMPLETE", "status", [
      "DRAFT",
      "COMPLETE",
    ]);
    const answer = choice(data.productAnswer ?? "UNKNOWN", "productAnswer", [
      "UNKNOWN",
      "NONE",
      "DECLINED",
      "SELECTED",
    ]);
    const selected = [
      ...new Set(
        list(data.products ?? [], "products", (v) =>
          choice(v, "product", products),
        ),
      ),
    ];
    const observations = list(
      data.observations ?? [],
      "observations",
      observation,
    );
    if ((answer === "SELECTED") !== selected.length > 0)
      invalid("Product selection contradicts the product answer");
    if (!assessed && observations.length)
      invalid("Confirm visible conditions were assessed");
    if (
      new Set(observations.map((o) => o.category)).size !== observations.length
    )
      invalid("Duplicate pollution category");
    const stamp = now();
    await client.query(
      `INSERT INTO reports VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT ("sessionId") DO UPDATE SET
       swimmers=excluded.swimmers,surfers=excluded.surfers,participants=excluded.participants,
       fishing=excluded.fishing,leisure=excluded.leisure,sailing=excluded.sailing,notes=excluded.notes,
       status=excluded.status,"productAnswer"=excluded."productAnswer",
       assessed=excluded.assessed,"updatedAt"=excluded."updatedAt"`,
      [
        id,
        ...countFields.map((field) => count(data[field], field)),
        string(data.notes ?? "", "notes", 0, 3000),
        status,
        answer,
        assessed,
        existing?.createdAt ?? stamp,
        stamp,
      ],
    );
    if (!edit || input.observations !== undefined) {
      await client.query('DELETE FROM observations WHERE "sessionId"=$1', [id]);
      for (const o of observations) {
        await client.query(
          "INSERT INTO observations VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
          [
            randomUUID(),
            id,
            o.category,
            o.severity,
            o.description,
            o.latitude,
            o.longitude,
            JSON.stringify(o.photos),
            session.endedAt,
          ],
        );
      }
    }
    if (!edit || input.products !== undefined) {
      await client.query('DELETE FROM products WHERE "sessionId"=$1', [id]);
      for (const product of selected)
        await client.query("INSERT INTO products VALUES ($1,$2)", [
          id,
          product,
        ]);
    }
    return readReport(client, id);
  });
}
