import {
  randomUUID,
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { Pool } from "pg";
import type { IncomingMessage, ServerResponse } from "node:http";
import { now, one, transaction, type Database } from "./db.ts";
import { ApiError, string, invalid, type Input } from "./validation.ts";

const derive = promisify(scrypt);
const maxAge = 7 * 86400;
const dummy = "0".repeat(32) + ":" + "0".repeat(128);
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

async function passwordHash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  return (
    salt + ":" + ((await derive(password, salt, 64)) as Buffer).toString("hex")
  );
}

function credentials(input: Input, minimum: number) {
  const email = string(input.email, "email", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    invalid("Invalid email address");
  const password = input.password;
  if (
    typeof password !== "string" ||
    password.length < minimum ||
    password.length > 256
  )
    return invalid(`Password must contain ${minimum}–256 characters`);
  return { email, password };
}

export async function createUser(
  db: Database,
  input: Input,
  role: "SURFER" | "ADMIN",
) {
  const { email, password } = credentials(input, 12);
  const firstName = string(input.firstName, "first name", 1, 80);
  const lastName = string(input.lastName, "last name", 1, 80);
  const id = randomUUID();
  const hash = await passwordHash(password);
  const result = await db.query(
    `INSERT INTO users(id,"firstName","lastName",email,password,role,"createdAt")
     VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(email) DO NOTHING`,
    [id, firstName, lastName, email, hash, role, now()],
  );
  if (!result.rowCount) throw new ApiError(409, "Email is already registered");
  return id;
}

export async function login(db: Database, input: Input) {
  const { email, password } = credentials(input, 1);
  const user = await one<{ id: string; password: string }>(
    db,
    "SELECT id,password FROM users WHERE email=$1",
    [email],
  );
  const stored = String(user?.password ?? dummy);
  const candidate = await passwordHash(password, stored.split(":")[0]);
  if (!timingSafeEqual(Buffer.from(stored), Buffer.from(candidate)) || !user)
    throw new ApiError(401, "Invalid email or password");
  return String(user.id);
}

export const publicUser = (db: Database, id: string) =>
  one<{ id: string; role: "SURFER" | "ADMIN" }>(
    db,
    `SELECT id,"firstName","lastName","firstName"||' '||"lastName" AS name,email,
       role,"createdAt",location,level,units,"publicProfile","researchConsent"
     FROM users WHERE id=$1`,
    [id],
  );

function readToken(req: IncomingMessage) {
  return /(?:^|;\s*)surftrack=([a-f0-9]{64})(?:;|$)/.exec(
    req.headers.cookie ?? "",
  )?.[1];
}

export async function currentUser(db: Database, req: IncomingMessage) {
  const token = readToken(req);
  if (!token) return;
  const row = await one<{ userId: string }>(
    db,
    'SELECT "userId" FROM tokens WHERE digest=$1 AND expires>$2',
    [digest(token), Date.now()],
  );
  return row && publicUser(db, row.userId);
}

export async function setSession(
  db: Pool,
  req: IncomingMessage,
  res: ServerResponse,
  id?: string,
) {
  const old = readToken(req);
  const token = id ? randomBytes(32).toString("hex") : "";
  await transaction(db, async (client) => {
    if (old)
      await client.query("DELETE FROM tokens WHERE digest=$1", [digest(old)]);
    if (id) {
      await client.query("DELETE FROM tokens WHERE expires<=$1", [Date.now()]);
      await client.query("INSERT INTO tokens VALUES ($1,$2,$3)", [
        digest(token),
        id,
        Date.now() + maxAge * 1000,
      ]);
    }
  });
  res.setHeader(
    "Set-Cookie",
    `surftrack=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${id ? maxAge : 0}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
}
