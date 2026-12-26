import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serializePin } from "@/db";
import { pins } from "@/db/schema";
import { isPgForeignKeyViolation, jsonError, requireDb } from "@/lib/api-helpers";
import { pinPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get("roomId");

  const rows = roomId
    ? await db
        .select()
        .from(pins)
        .where(eq(pins.room_id, roomId))
        .orderBy(asc(pins.label))
    : await db.select().from(pins).orderBy(asc(pins.label));

  return NextResponse.json({ pins: rows.map(serializePin) });
}

export async function POST(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const body = await request.json().catch(() => null);
  const parsed = pinPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid pin payload", 400, parsed.error.flatten());
  }

  const id = parsed.data.id ?? `pin-${crypto.randomUUID()}`;
  try {
    const [row] = await db
      .insert(pins)
      .values({
        id,
        room_id: parsed.data.room_id,
        label: parsed.data.label,
        x_percent: parsed.data.x_percent,
        y_percent: parsed.data.y_percent,
        spot_photo_url: parsed.data.spot_photo_url,
        updated_at: parsed.data.updated_at,
      })
      .returning();
    return NextResponse.json({ pin: serializePin(row) }, { status: 201 });
  } catch (err) {
    if (isPgForeignKeyViolation(err)) {
      return jsonError("Referenced room does not exist", 404);
    }
    return jsonError(err instanceof Error ? err.message : "Failed to create pin", 500);
  }
}
