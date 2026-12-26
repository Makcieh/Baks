import { authenticated } from "./cloud-session";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, type AppDatabase } from "@/db";

export function dbNotConfiguredResponse() {
  return NextResponse.json(
    {
      configured: false,
      error: "Neon Postgres DATABASE_URL is not configured. Running in local-only mode.",
    },
    { status: 503 }
  );
}

export async function requireDb(): Promise<
  | { db: AppDatabase; response: null }
  | { db: null; response: NextResponse }> {
  if (process.env.DATABASE_URL?.trim()) {
    if ((await headers()).get("sec-fetch-site") === "cross-site" || !(await authenticated())) {
      return { db: null, response: jsonError("Sign in to cloud sync in Settings.", 401) };
    }
  }
  const db = getDb();
  if (!db) {
    return { db: null, response: dbNotConfiguredResponse() };
  }
  return { db, response: null };
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status }
  );
}

export function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: string; cause?: { code?: string } };
  return record.code === "23505" || record.cause?.code === "23505";
}

export function isPgForeignKeyViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: string; cause?: { code?: string } };
  return record.code === "23503" || record.cause?.code === "23503";
}
