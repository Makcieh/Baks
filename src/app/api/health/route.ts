import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      configured: false,
      connected: false,
      mode: "local-only",
    });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({
      ok: true,
      configured: false,
      connected: false,
      mode: "local-only",
    });
  }

  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({
      ok: true,
      configured: true,
      connected: true,
      mode: "neon",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        connected: false,
        error: err instanceof Error ? err.message : "Database connection failed",
      },
      { status: 500 }
    );
  }
}
