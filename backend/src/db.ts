import { readFileSync, readdirSync } from "node:fs";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

export const now = () => new Date().toISOString();
export type Database = Pick<Pool, "query">;
export type SQLValue = string | number | boolean | Date | null;

export async function rows<T extends QueryResultRow = QueryResultRow>(
  db: Database,
  sql: string,
  values: SQLValue[] = [],
) {
  return (await db.query<T>(sql, values)).rows;
}

export async function one<T extends QueryResultRow = QueryResultRow>(
  db: Database,
  sql: string,
  values: SQLValue[] = [],
): Promise<T | undefined> {
  return (await rows<T>(db, sql, values))[0];
}

export async function transaction<T>(
  db: Pool,
  run: (client: PoolClient) => Promise<T>,
  readOnly = false,
): Promise<T> {
  const client = await db.connect();
  let discard = false;
  try {
    await client.query(
      readOnly ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN",
    );
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}

export async function openDatabase(
  connectionString = process.env.DATABASE_URL,
  schema?: string,
) {
  if (!connectionString)
    throw new Error(
      "Set DATABASE_URL in the backend .env file or process environment.",
    );
  if (schema && !/^[a-z][a-z0-9_]*$/.test(schema))
    throw new Error("Invalid database schema");
  const db = new Pool({
    connectionString,
    connectionTimeoutMillis: 5000,
    ...(schema ? { options: `-c search_path=${schema}` } : {}),
  });
  db.on("error", (error) =>
    console.error("Idle PostgreSQL connection error:", error.message),
  );
  try {
    await transaction(db, async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(883012404)");
      await client.query(
        "CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)",
      );
      const folder = new URL("../migrations/", import.meta.url);
      for (const name of readdirSync(folder)
        .filter((file) => file.endsWith(".sql"))
        .sort()) {
        if (await one(client, "SELECT 1 FROM migrations WHERE name=$1", [name]))
          continue;
        await client.query(readFileSync(new URL(name, folder), "utf8"));
        await client.query("INSERT INTO migrations VALUES ($1)", [name]);
      }
    });
    return db;
  } catch (error) {
    await db.end();
    throw error;
  }
}

export async function seedCatalog(db: Pool) {
  await transaction(db, async (client) => {
    for (const spot of [
      ["la-graviere", "La Gravière", "Hossegor", "France"],
      ["cote-des-basques", "Côte des Basques", "Biarritz", "France"],
      ["lafitenia", "Lafitenia", "Saint-Jean-de-Luz", "France"],
      ["les-estagnots", "Les Estagnots", "Seignosse", "France"],
      ["hendaye", "Grande Plage", "Hendaye", "France"],
      ["zarautz", "Zarautz", "Zarautz", "Spain"],
    ]) {
      await client.query(
        `INSERT INTO spots(id,name,city,country,source,"createdAt","updatedAt")
         VALUES ($1,$2,$3,$4,'demo',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO NOTHING`,
        spot,
      );
    }
  });
}
