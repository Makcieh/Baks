import { desc, eq, ilike } from "drizzle-orm";
import { NextResponse } from "next/server";
import { serializeBox } from "@/db";
import { boxes, pins } from "@/db/schema";
import {
  isPgForeignKeyViolation,
  isPgUniqueViolation,
  jsonError,
  requireDb,
} from "@/lib/api-helpers";
import { boxPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const { searchParams } = new URL(request.url);
  const pinId = searchParams.get("pinId");
  const roomId = searchParams.get("roomId");
  const code = searchParams.get("code");

  if (code) {
    const rows = await db
      .select()
      .from(boxes)
      .where(ilike(boxes.qr_code, code.trim()));
    return NextResponse.json({ boxes: rows.map(serializeBox) });
  }

  if (pinId) {
    const rows = await db
      .select()
      .from(boxes)
      .where(eq(boxes.pin_id, pinId))
      .orderBy(desc(boxes.updated_at));
    return NextResponse.json({ boxes: rows.map(serializeBox) });
  }

  if (roomId) {
    const rows = await db
      .select({ box: boxes })
      .from(boxes)
      .innerJoin(pins, eq(boxes.pin_id, pins.id))
      .where(eq(pins.room_id, roomId))
      .orderBy(desc(boxes.updated_at));
    return NextResponse.json({ boxes: rows.map((r) => serializeBox(r.box)) });
  }

  const rows = await db.select().from(boxes).orderBy(desc(boxes.updated_at));
  return NextResponse.json({ boxes: rows.map(serializeBox) });
}

export async function POST(request: Request) {
  const { db, response } = await requireDb();
  if (!db) return response;

  const body = await request.json().catch(() => null);
  const parsed = boxPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid box payload", 400, parsed.error.flatten());
  }

  const id = parsed.data.id ?? `box-${crypto.randomUUID()}`;
  try {
    const [row] = await db
      .insert(boxes)
      .values({
        id,
        pin_id: parsed.data.pin_id,
        name: parsed.data.name,
        qr_code: parsed.data.qr_code,
        profile: parsed.data.profile,
        thumbnail_url: parsed.data.thumbnail_url,
        updated_at: parsed.data.updated_at,
      })
      .returning();
    return NextResponse.json({ box: serializeBox(row) }, { status: 201 });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return jsonError("A box with that QR code already exists", 409);
    }
    if (isPgForeignKeyViolation(err)) {
      return jsonError("Referenced storage pin does not exist", 404);
    }
    return jsonError(err instanceof Error ? err.message : "Failed to create box", 500);
  }
}
