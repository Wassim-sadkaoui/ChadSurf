import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { now, one, transaction, type Database } from "./db.ts";
import {
  ApiError,
  invalid,
  instant,
  string,
  type Input,
} from "./validation.ts";

export const sessionSelect = `SELECT s.id,s."spotId",s.date,s."endedAt",s.duration,s.status,s.conditions,
  s."pausedAt",s."pausedMs"::double precision AS "pausedMs",s."createdAt",s."updatedAt",0 AS waves,
  EXISTS(SELECT 1 FROM reports r WHERE r."sessionId"=s.id AND r.status='COMPLETE') AS report
  FROM sessions s`;

type Session = {
  id: string;
  spotId: string;
  date: Date;
  endedAt: Date | null;
  pausedAt: Date | null;
  pausedMs: number;
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
};

export async function ownedSession(
  db: Database,
  userId: string,
  id: string,
  lock = false,
) {
  const row = await one<Session>(
    db,
    sessionSelect +
      ' WHERE s."userId"=$1 AND s.id=$2' +
      (lock ? " FOR UPDATE OF s" : ""),
    [userId, id],
  );
  if (!row) throw new ApiError(404, "Session not found");
  return row;
}

async function location(db: Database, value: unknown) {
  const id = string(value, "spotId");
  if (!(await one(db, "SELECT 1 FROM spots WHERE id=$1", [id])))
    throw new ApiError(404, "Spot not found");
  return id;
}

function times(start: unknown, end: unknown) {
  const date = instant(start, "date");
  const endedAt = instant(end, "endedAt");
  if (endedAt <= date || endedAt > now())
    invalid("End must be after start and not in the future");
  return { date, endedAt };
}

export async function createSession(
  db: Pool,
  userId: string,
  input: Input,
  active: boolean,
) {
  return transaction(db, async (client) => {
    const spotId = await location(client, input.spotId);
    const stamp = now();
    const { date, endedAt } = active
      ? { date: stamp, endedAt: null }
      : times(input.date, input.endedAt);
    const id = randomUUID();
    const result = await client.query(
      `INSERT INTO sessions(id,"userId","spotId",date,"endedAt",status,"createdAt","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7)
       ON CONFLICT ("userId") WHERE status='ACTIVE' DO NOTHING`,
      [
        id,
        userId,
        spotId,
        date,
        endedAt,
        active ? "ACTIVE" : "COMPLETED",
        stamp,
      ],
    );
    if (!result.rowCount)
      throw new ApiError(409, "You already have an active session");
    return ownedSession(client, userId, id);
  });
}

export async function finishSession(db: Pool, userId: string, id: string) {
  return transaction(db, async (client) => {
    const session = await ownedSession(client, userId, id, true);
    if (session.status === "COMPLETED") return session;
    if (session.status !== "ACTIVE")
      throw new ApiError(409, "Session is not active");
    const stamp = now();
    if (Date.parse(stamp) <= session.date.getTime())
      throw new ApiError(409, "Try finishing again in a moment");
    await client.query(
      `UPDATE sessions SET status='COMPLETED',"endedAt"=$1,"updatedAt"=$1,"pausedAt"=NULL,"pausedMs"=$2 WHERE id=$3`,
      [stamp, pauseTime(session, stamp), id],
    );
    return ownedSession(client, userId, id);
  });
}

function pauseTime(session: Session, stamp: string) {
  const since = session.pausedAt
    ? Math.max(0, Date.parse(stamp) - session.pausedAt.getTime())
    : 0;
  return session.pausedMs + since;
}

export async function togglePause(
  db: Pool,
  userId: string,
  id: string,
  pause: boolean,
) {
  return transaction(db, async (client) => {
    const session = await ownedSession(client, userId, id, true);
    if (session.status !== "ACTIVE")
      throw new ApiError(409, "Session is not active");
    if (Boolean(session.pausedAt) === pause) return session;
    const stamp = now();
    await client.query(
      'UPDATE sessions SET "pausedAt"=$1,"pausedMs"=$2,"updatedAt"=$3 WHERE id=$4',
      [pause ? stamp : null, pauseTime(session, stamp), stamp, id],
    );
    return ownedSession(client, userId, id);
  });
}

export async function updateSession(
  db: Pool,
  userId: string,
  id: string,
  input: Input,
) {
  return transaction(db, async (client) => {
    const session = await ownedSession(client, userId, id, true);
    if (session.status === "ACTIVE" && input.status === "CANCELLED") {
      await client.query(
        `UPDATE sessions SET status='CANCELLED',"pausedAt"=NULL,"updatedAt"=$1 WHERE id=$2`,
        [now(), id],
      );
    } else {
      const previousEnd = session.endedAt?.toISOString();
      if (
        session.status !== "COMPLETED" ||
        !previousEnd ||
        input.status !== undefined
      )
        throw new ApiError(409, "Only completed sessions can be edited");
      const previousDate = session.date.toISOString();
      const { date, endedAt } = times(
        input.date ?? previousDate,
        input.endedAt ?? previousEnd,
      );
      const spotId =
        input.spotId === undefined
          ? session.spotId
          : await location(client, input.spotId);
      const pausedMs =
        date === previousDate && endedAt === previousEnd ? session.pausedMs : 0;
      await client.query(
        'UPDATE sessions SET date=$1,"endedAt"=$2,"spotId"=$3,"updatedAt"=$4,"pausedMs"=$5 WHERE id=$6',
        [date, endedAt, spotId, now(), pausedMs, id],
      );
    }
    return ownedSession(client, userId, id);
  });
}
