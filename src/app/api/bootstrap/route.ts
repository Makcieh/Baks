import { requireDb } from "@/lib/api-helpers";
import { asc, desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  isDatabaseConfigured,
  serializeBox,
  serializeItem,
  serializePin,
  serializeRoom,
} from "@/db";
import { boxes, items, pins, rooms } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      snapshot: null,
      serverTime: new Date().toISOString(),
    });
  }

  const { db, response } = await requireDb();
  if (!db) return response;
  try {
    const [roomRows, pinRows, boxRows, itemRows] = await Promise.all([
      db.select().from(rooms).orderBy(asc(rooms.sort_order), asc(rooms.name)),
      db.select().from(pins).orderBy(asc(pins.label)),
      db.select().from(boxes).orderBy(desc(boxes.updated_at)),
      db.select().from(items).orderBy(desc(items.updated_at)),
    ]);

    return NextResponse.json({
      configured: true,
      snapshot: {
        rooms: roomRows.map(serializeRoom),
        pins: pinRows.map(serializePin),
        boxes: boxRows.map(serializeBox),
        items: itemRows.map(serializeItem),
      },
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        error:
          err instanceof Error ? err.message : "Failed to load inventory snapshot",
      },
      { status: 500 }
    );
  }
}
